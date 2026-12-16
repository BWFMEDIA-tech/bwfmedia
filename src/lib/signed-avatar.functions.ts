// @auth-exempt: returns short-lived signed URLs for public-readable avatar paths only.
import { createServerFn } from "@tanstack/react-start";
import { artworkOwner, avatarObjectPath, publicArtworkPaths, queuedArtworkPaths } from "./public-artwork";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

// Legacy queued covers may no longer have a profile-library row. Keep them
// private: authorize through the caller's existing queue RLS, not the public signer.
export const signQueuedArtworkUrls = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data: { urls: string[] }) => data)
  .handler(async ({ data, context }) => {
    const urls = data.urls.filter((url) => typeof url === "string").slice(0, 100);
    const paths = urls.map(avatarObjectPath).filter((path): path is string => path !== null);
    const results: Record<string, string | null> = {};
    if (!paths.length) return { results, expiresIn: 600 };
    const owners = [...new Set(paths.map(artworkOwner).filter((owner): owner is string => owner !== null))];
    const { data: tracks, error } = await context.supabase.from("play_tracks")
      .select("cover_url, artist_user_id")
      .eq("status", "queued")
      .in("artist_user_id", owners);
    if (error) throw new Error("Unable to load queue artwork");
    const allowed = queuedArtworkPaths(tracks ?? [], paths);
    if (!allowed.size) return { results, expiresIn: 600 };
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { signApprovedMedia } = await import("./storage/sign-media.server");
    const signed = await signApprovedMedia({ bucket: "avatars", references: [...allowed], expiresIn: 600,
      signLegacy: async (legacy) => {
        const { data: urls, error } = await supabaseAdmin.storage.from("avatars").createSignedUrls(legacy, 600);
        if (error) throw new Error("Unable to load queue artwork");
        return Object.fromEntries((urls ?? []).filter((item) => item.path).map((item) => [item.path, item.signedUrl ?? null]));
      },
    });
    for (const url of urls) {
      const path = avatarObjectPath(url);
      results[url] = path ? signed[path] ?? null : null;
    }
    return { results, expiresIn: 600 };
  });

/**
 * Mint a short-lived signed URL for a private `avatars/` storage object.
 * Accepts either the bare storage path (e.g. "<uid>/avatar.png") or a full
 * public-URL string (`/storage/v1/object/public/avatars/...`) so existing
 * `profiles.avatar_url` rows work without a migration.
 * Public endpoint — avatars are intended to be broadly visible.
 */
export const signAvatarUrl = createServerFn({ method: "POST" })
  .inputValidator((data: { url: string; expiresIn?: number }) => data)
  .handler(async ({ data }) => {
    const path = avatarObjectPath(data.url);
    if (!path) return { url: null as string | null, expiresIn: 0 };
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    if (!(await publicArtworkPaths(supabaseAdmin, [path])).has(path)) return { url: null as string | null, expiresIn: 0 };
    const expiresIn = Math.min(Math.max(data.expiresIn ?? 3600, 60), path.startsWith("r2:") ? 600 : 60 * 60 * 24);
    const { signApprovedMedia } = await import("./storage/sign-media.server");
    const signed = await signApprovedMedia({ bucket: "avatars", references: [path], expiresIn,
      signLegacy: async (legacy) => {
        const { data: urls } = await supabaseAdmin.storage.from("avatars").createSignedUrl(legacy[0] ?? "", expiresIn);
        return { [path]: urls?.signedUrl ?? null };
      },
    }).catch(() => ({} as Record<string, string | null>));
    return { url: signed[path] ?? null, expiresIn: signed[path] ? expiresIn : 0 };
  });

/**
 * Batch sign many avatar URLs in a single round-trip. Returns a map of
 * originalUrl -> signedUrl (or null when un-signable).
 */
export const signAvatarUrls = createServerFn({ method: "POST" })
  .inputValidator((data: { urls: string[]; expiresIn?: number; width?: number }) => data)
  .handler(async ({ data }) => {
    // Optional display width: serve a resized, compressed copy instead of the original upload.
    const width = data.width ? Math.min(Math.max(Math.round(data.width), 64), 2000) : 0;
    const expiresIn = Math.min(Math.max(data.expiresIn ?? 3600, 60), 60 * 60 * 24);
    const out: Record<string, string | null> = {};
    const pathMap = new Map<string, string>(); // path -> originalUrl
    for (const u of data.urls) {
      if (!u || typeof u !== "string") continue;
      const path = avatarObjectPath(u);
      if (!path) {
        out[u] = null;
        continue;
      }
      pathMap.set(path, u);
    }
    if (pathMap.size === 0) return { results: out, expiresIn };
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const allowed = await publicArtworkPaths(supabaseAdmin, Array.from(pathMap.keys()).slice(0, 500));
    for (const [p, original] of pathMap) if (!allowed.has(p)) { out[original] = null; pathMap.delete(p); }
    if (pathMap.size === 0) return { results: out, expiresIn };
    const paths = Array.from(pathMap.keys());
    const { signApprovedMedia } = await import("./storage/sign-media.server");
    const { reuseSignedLink, saveSignedLink, signedLinkKey } = await import("./signed-link-cache.server");
    const now = Date.now();
    // Access was checked above; an already-prepared link is reused so every
    // visitor gets the same address and the resized picture is served from cache.
    let soonest = now + expiresIn * 1000;
    const keyOf = (p: string) => signedLinkKey(p, pathMap.get(p)?.match(/[?&]v=([^&]+)/)?.[1] ?? null, width);
    const signed = await signApprovedMedia({ bucket: "avatars", references: paths, expiresIn,
      signLegacy: async (legacy) => {
        const bucket = supabaseAdmin.storage.from("avatars");
        const ready: Record<string, string | null> = {};
        const missing: string[] = [];
        for (const p of legacy) {
          const hit = reuseSignedLink(keyOf(p), expiresIn, now);
          if (hit) { ready[p] = hit.url; soonest = Math.min(soonest, hit.expiresAt); }
          else missing.push(p);
        }
        if (!missing.length) return ready;
        if (width) {
          await Promise.all(missing.map(async (p) => {
            const { data: one } = await bucket.createSignedUrl(p, expiresIn, { transform: { width, height: width, resize: "contain", quality: 75 } });
            ready[p] = one?.signedUrl ?? null;
          }));
        } else {
          const { data: urls } = await bucket.createSignedUrls(missing, expiresIn);
          for (const item of urls ?? []) if (item.path) ready[item.path] = item.signedUrl ?? null;
        }
        for (const p of missing) { const url = ready[p]; if (url) saveSignedLink(keyOf(p), url, expiresIn, now); }
        return ready;
      },
    }).catch(() => ({} as Record<string, string | null>));
    for (const [path, original] of pathMap) out[original] = signed[path] ?? null;
    return { results: out, expiresIn: Math.max(60, Math.floor((soonest - now) / 1000)) };
  });