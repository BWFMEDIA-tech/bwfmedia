import { createServerFn } from "@tanstack/react-start";
import { getRequest, getRequestHeader, getRequestIP } from "@tanstack/react-start/server";
import { createIdempotencyKey, runIdempotent } from "@/lib/idempotency";
import { mediaIdentity, mediaObjectPath } from "./storage/media-reference";
const BUCKET = "artist-audio";
/** Lifetime of a listener link; only links of this lifetime are shared between listeners. */
const PUBLISHED_LINK_SECONDS = 600;

/**
 * Mint a short-lived signed URL for a private `artist-audio/` storage object.
 * Accepts a full public URL, an existing signed URL (re-signs from path), or a
 * bare storage path.
 */
export const signAudioUrl = createServerFn({ method: "POST" })
  .inputValidator((data: { url: string; expiresIn?: number }) => data)
  .handler(async ({ data }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    let userId: string | null = null;
    try {
      const authHeader = getRequestHeader("authorization") ?? "";
      const token = authHeader.startsWith("Bearer ") ? authHeader.slice(7) : "";
      if (token) {
        const { data: authData } = await supabaseAdmin.auth.getUser(token);
        userId = authData.user?.id ?? null;
      }
    } catch {
      userId = null;
    }
    // Capture request metadata for audit logging.
    let ip: string | null = null;
    let ua: string | null = null;
    try {
      getRequest();
      ip = getRequestIP({ xForwardedFor: true }) ?? null;
      ua = getRequestHeader("user-agent") ?? null;
    } catch {
      /* outside request context (tests) */
    }

    const audit = (
      outcome: "allowed" | "denied" | "rate_limited" | "invalid",
      reason: string,
      storagePath: string | null,
      metadata: Record<string, unknown> = {},
    ) => {
      (supabaseAdmin as any)
        .from("signed_audio_access_log")
        .insert({
          user_id: userId,
          outcome,
          reason,
          storage_path: storagePath,
          ip,
          user_agent: ua,
          metadata,
        })
        .then(({ error }: { error: unknown }) => {
          if (error) console.error("[signAudioUrl] audit insert failed", error);
        });
    };

    // Rate limit: 60 calls / minute per user, 120 / minute per IP. Both checks
    // run together so a song start waits for one round trip, not two.
    const limit = (bucketKey: string, maxHits: number) =>
      supabaseAdmin.rpc("check_rate_limit", {
        _bucket_key: bucketKey,
        _action: "sign_audio_url",
        _max_hits: maxHits,
        _window_secs: 60,
      });
    const [rl, rlIp] = await Promise.all([
      userId ? limit(`u:${userId}`, 60) : null,
      ip ? limit(`ip:${ip}`, 120) : null,
    ]);
    if (rl?.data && Array.isArray(rl.data) && rl.data[0]?.allowed === false) {
      audit("rate_limited", "rate_limit_user", null, { retry_after_secs: rl.data[0].retry_after_secs });
      throw new Response("Too Many Requests", { status: 429 });
    }
    if (rlIp?.data && Array.isArray(rlIp.data) && rlIp.data[0]?.allowed === false) {
      audit("rate_limited", "rate_limit_ip", null, { retry_after_secs: rlIp.data[0].retry_after_secs });
      throw new Response("Too Many Requests", { status: 429 });
    }

    const path = mediaIdentity(data.url, BUCKET);
    if (!path) {
      audit("invalid", "invalid_path", null, { input: data.url.slice(0, 200) });
      return { url: null as string | null, expiresIn: 0 };
    }

    // Authorization: allow if (a) caller owns the path under play/<userId>/,
    // (b) caller is an admin, or (c) path is referenced by a published
    // play_tracks row (queued/playing) so listeners can stream it.
    const objectPath = mediaObjectPath(path, BUCKET);
    const ownsPath = !!userId && !!objectPath && objectPath.startsWith(`play/${userId}/`);
    let authorized = ownsPath;
    let reason = ownsPath ? "owner" : "";

    const refersToPath = (u: unknown) =>
      typeof u === "string" && mediaIdentity(u, BUCKET) === path;
    if (path.includes("..")) {
      audit("invalid", "invalid_path", null);
      return { url: null as string | null, expiresIn: 0 };
    }

    // A link already prepared for a published song is handed to the next
    // listener of that song. Rate limits and the audit entry above still apply.
    const { reuseSignedLink, saveSignedLink } = await import("./signed-link-cache.server");
    const publishedKey = `audio:${path}`;
    const reused = reuseSignedLink(publishedKey, PUBLISHED_LINK_SECONDS, Date.now());
    if (reused) {
      const remaining = Math.floor((reused.expiresAt - Date.now()) / 1000);
      audit("allowed", "published_track_reused", path, { expires_in: remaining });
      return { url: reused.url as string | null, expiresIn: remaining };
    }

    if (!authorized) {
      // The admin check and the published-song lookup run together.
      const [adminResult, trackResult] = await Promise.all([
        userId ? supabaseAdmin.rpc("has_role", { _user_id: userId, _role: "admin" }) : null,
        supabaseAdmin
          .from("play_tracks")
          .select("id, audio_url")
          .in("status", ["queued", "playing", "completed"])
          .ilike("audio_url", `%${path}%`)
          .limit(20),
      ]);
      if (adminResult?.data === true) {
        authorized = true;
        reason = "admin";
      } else if ((trackResult.data ?? []).some((t: any) => refersToPath(t.audio_url))) {
        authorized = true;
        reason = "published_track";
      }
    }

    if (!authorized) {
      // Song currently playing on a live artist's setlist.
      const { data: item } = await (supabaseAdmin as any)
        .from("live_setlist_items")
        .select("id, audio_url, streams!inner(status)")
        .eq("status", "playing")
        .eq("streams.status", "live")
        .ilike("audio_url", `%${path}%`)
        .limit(20);
      if ((item ?? []).some((t: any) => refersToPath(t.audio_url))) {
        authorized = true;
        reason = "live_setlist";
      }
    }

    if (!authorized && userId) {
      // Paid music uses the immutable purchase snapshot, not current public
      // visibility. Refunded and charged-back purchases no longer authorize.
      const { data: candidates } = await supabaseAdmin
        .from("play_tracks")
        .select("id, audio_url")
        .ilike("audio_url", `%${path}%`)
        .limit(20);
      for (const candidate of candidates ?? []) {
        if (!refersToPath(candidate.audio_url)) continue;
        const { data: purchased } = await supabaseAdmin.rpc("pwyw_purchased_track", {
          _user_id: userId,
          _track_id: candidate.id,
        });
        if (purchased) {
          authorized = true;
          reason = "pwyw_purchase";
          break;
        }
      }
    }

    if (!authorized) {
      audit("denied", "not_authorized", path);
      return { url: null as string | null, expiresIn: 0 };
    }

    // Cap signed URL lifetime to 10 minutes for listener access.
    const expiresIn = Math.min(Math.max(data.expiresIn ?? 600, 60), 60 * 10);
    const sign = async () => {
      const { signApprovedMedia } = await import("./storage/sign-media.server");
      const signed = await signApprovedMedia({ bucket: BUCKET, references: [path], expiresIn,
        signLegacy: async (paths) => {
          const { data: urls } = await supabaseAdmin.storage.from(BUCKET).createSignedUrl(paths[0] ?? "", expiresIn);
          return { [path]: urls?.signedUrl ?? null };
        },
      }).catch(() => ({} as Record<string, string | null>));
      if (!signed[path]) {
        audit("denied", "sign_failed", path);
        return { url: null as string | null, expiresIn: 0 };
      }
      audit("allowed", reason || "ok", path, { expires_in: expiresIn });
      if (reason === "published_track" && expiresIn === PUBLISHED_LINK_SECONDS) {
        saveSignedLink(publishedKey, signed[path] as string, expiresIn, Date.now());
      }
      return { url: signed[path], expiresIn };
    };

    if (!userId) return sign();

    // Idempotent per (user, path, 5-minute bucket): duplicate calls within
    // the bucket return the same signed URL instead of minting a new one.
    // The bucket keeps cached URLs comfortably inside the 10-minute expiry.
    const bucket = Math.floor(Date.now() / (5 * 60 * 1000));
    return runIdempotent({
      supabase: supabaseAdmin,
      userId,
      key: createIdempotencyKey("sign_audio", `${path}:${expiresIn}:${bucket}`, userId),
      action: "sign_audio",
      handler: sign,
    });
  });