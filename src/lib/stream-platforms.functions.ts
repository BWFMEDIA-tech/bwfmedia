import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { isStreamPlatformKey, type StreamPlatformKey } from "./stream-platforms/registry";
import { isManualRtmpPlatform, normalizeRtmpUrl, type ManualRtmpPlatform } from "./stream-platforms/rtmp";

// Build the authorize URL for an OAuth-based streaming platform. The user
// browser is then redirected to this URL. We generate a signed HMAC `state`
// carrying the current user id + a nonce so the callback can trust who is
// completing the flow without a session lookup.
export const getStreamPlatformAuthorizeUrl = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) =>
    z
      .object({
        platform: z.enum(["twitch", "youtube", "facebook"]),
        origin: z.string().url(),
      })
      .parse(d),
  )
  .handler(async ({ data, context }) => {
    const { OAUTH_PROVIDERS, providerConfigured, providerRedirectUri } = await import(
      "./stream-platforms/oauth-providers.server"
    );
    const { signOAuthState } = await import("./stream-platforms/state.server");
    const cfg = OAUTH_PROVIDERS[data.platform];
    if (!cfg) throw new Error("Unknown platform");
    if (!providerConfigured(cfg)) {
      return { ok: false as const, reason: "not_configured", envVars: [cfg.clientIdEnv, cfg.clientSecretEnv] };
    }
    const clientId = process.env[cfg.clientIdEnv]!;
    const { validateReturnUrl } = await import("@/lib/validate-return-url");
    // Only the app's own domains may receive the OAuth callback.
    const safeOrigin = new URL(validateReturnUrl(data.origin)).origin;
    const redirectUri = providerRedirectUri(safeOrigin, data.platform);
    const state = await signOAuthState({ userId: context.userId, platform: data.platform });
    const params = new URLSearchParams({
      client_id: clientId,
      redirect_uri: redirectUri,
      response_type: "code",
      scope: cfg.scope,
      state,
    });
    // Google requires offline access + consent prompt to get a refresh_token.
    if (data.platform === "youtube") {
      params.set("access_type", "offline");
      params.set("prompt", "consent");
    }
    return { ok: true as const, url: `${cfg.authorizeUrl}?${params.toString()}` };
  });

// List the current user's linked streaming platforms (metadata only —
// tokens/keys never leave the server).
export const listMyStreamPlatformConnections = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { data, error } = await context.supabase
      .from("stream_platform_connections")
      .select("id, platform, account_label, connected_at, broadcast_id, broadcast_title")
      .eq("user_id", context.userId)
      .order("connected_at", { ascending: false });
    if (error) throw new Error("Could not load connected platforms");
    return data ?? [];
  });

export const disconnectStreamPlatform = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => z.object({ platform: z.string().min(1).max(32) }).parse(d))
  .handler(async ({ data, context }) => {
    if (!isStreamPlatformKey(data.platform)) throw new Error("Unknown platform");
    // ON DELETE CASCADE on stream_platform_credentials handles token cleanup.
    const { error } = await context.supabase
      .from("stream_platform_connections")
      .delete()
      .eq("user_id", context.userId)
      .eq("platform", data.platform);
    if (error) throw new Error("Could not disconnect this platform");
    return { ok: true };
  });

const manualRtmpInput = z
  .object({
    platform: z.enum(["kick", "instagram", "x"]),
    accountLabel: z.string().trim().min(1).max(80),
    rtmpUrl: z.string().trim().url().max(400),
    rtmpKey: z.string().trim().min(4).max(400).regex(/^\S+$/, "Stream keys cannot contain spaces"),
    broadcastId: z.string().trim().max(120).regex(/^[A-Za-z0-9:_-]+$/).optional(),
    broadcastTitle: z.string().trim().max(120).optional(),
  })
  .superRefine((value, ctx) => {
    if (value.platform === "x" && !value.broadcastId) {
      ctx.addIssue({ code: "custom", path: ["broadcastId"], message: "Enter the X broadcast ID" });
    }
    if (value.platform === "x" && !value.broadcastTitle) {
      ctx.addIssue({ code: "custom", path: ["broadcastTitle"], message: "Enter the X broadcast title" });
    }
  });

type ManualRtmpInput = z.infer<typeof manualRtmpInput>;

async function saveManualRtmp(data: ManualRtmpInput, userId: string) {
  const platform: ManualRtmpPlatform = data.platform;
  // Validate again on the server; client-side defaults are not an authorization boundary.
  const rtmpUrl = normalizeRtmpUrl(platform, data.rtmpUrl);
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const { data: conn, error: cErr } = await supabaseAdmin
    .from("stream_platform_connections")
    .upsert(
      {
        user_id: userId,
        platform,
        account_label: data.accountLabel,
        broadcast_id: platform === "x" ? data.broadcastId ?? null : null,
        broadcast_title: platform === "x" ? data.broadcastTitle ?? null : null,
        updated_at: new Date().toISOString(),
      },
      { onConflict: "user_id,platform" },
    )
    .select("id")
    .single();
  if (cErr || !conn) throw new Error("Failed to save connection");
  const { error: credErr } = await supabaseAdmin.from("stream_platform_credentials").upsert({
    connection_id: conn.id,
    rtmp_url: rtmpUrl,
    rtmp_key: data.rtmpKey,
    updated_at: new Date().toISOString(),
  });
  if (credErr) throw new Error("Failed to save private stream credentials");
  return { ok: true };
}

export const saveStreamPlatformRtmp = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => manualRtmpInput.parse(d))
  .handler(async ({ data, context }) => saveManualRtmp(data, context.userId));

// Preserve the original Kick endpoint for existing callers.
export const saveKickRtmp = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) =>
    z
      .object({
        accountLabel: z.string().trim().min(1).max(80),
        rtmpUrl: z.string().trim().url().max(400),
        rtmpKey: z.string().trim().min(4).max(400).regex(/^\S+$/, "Stream keys cannot contain spaces"),
      })
      .parse(d),
  )
  .handler(async ({ data, context }) =>
    saveManualRtmp({ ...data, platform: "kick" }, context.userId),
  );

// Save the existing destination choices and start one isolated media output
// per supported platform. Every failure is contained to its own destination.
export const setStreamDestinations = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) =>
    z
      .object({
        streamId: z.string().uuid(),
        platforms: z.array(z.string().min(1).max(32)).max(8),
      })
      .parse(d),
  )
  .handler(async ({ data, context }) => {
    const platforms = [...new Set(data.platforms)];
    if (!platforms.every(isStreamPlatformKey)) throw new Error("Unknown streaming destination");
    const { data: stream, error } = await context.supabase
      .from("streams")
      .select("id, host_id, room_name, status")
      .eq("id", data.streamId)
      .eq("host_id", context.userId)
      .maybeSingle();
    if (error || !stream) throw new Error("Stream not found");
    if (stream.status !== "live") throw new Error("Destinations can only be changed on a live stream");
    if (platforms.length === 0) return { ok: true, inserted: 0 };
    const { startStreamDestinations } = await import("./stream-platforms/multistream.server");
    await startStreamDestinations({
      streamId: stream.id,
      userId: context.userId,
      roomName: stream.room_name,
      platforms: platforms as StreamPlatformKey[],
    });
    return { ok: true, inserted: platforms.length };
  });

export const listStreamDestinations = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => z.object({ streamId: z.string().uuid() }).parse(d))
  .handler(async ({ data, context }) => {
    const { data: stream, error: streamError } = await context.supabase
      .from("streams")
      .select("id, room_name")
      .eq("id", data.streamId)
      .eq("host_id", context.userId)
      .maybeSingle();
    if (streamError || !stream) throw new Error("Stream not found");
    const { syncStreamDestinations } = await import("./stream-platforms/multistream.server");
    await syncStreamDestinations(stream.id, stream.room_name);
    const { data: rows, error } = await context.supabase
      .from("stream_destinations")
      .select("id, platform, status, error_message, started_at, ended_at")
      .eq("stream_id", data.streamId)
      .eq("user_id", context.userId)
      .order("created_at", { ascending: true });
    if (error) throw new Error("Could not load destination statuses");
    return rows ?? [];
  });

export { isManualRtmpPlatform };
