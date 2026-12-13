import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { AccessToken } from "livekit-server-sdk";
import { TrackSource } from "@livekit/protocol";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { stageRoomAccess } from "./live-directory";
import { LIVE_PREVIEW_ID_PREFIX, previewGrant } from "./live-preview";

const tokenInput = z.object({
  roomName: z.string().min(1).max(128).regex(/^[a-zA-Z0-9_-]+$/),
  preview: z.boolean().optional(),
});

export const getLiveKitToken = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input) => tokenInput.parse(input))
  .handler(async ({ data, context }) => {
    const apiKey = process.env.LIVEKIT_API_KEY;
    const apiSecret = process.env.LIVEKIT_API_SECRET;
    const wsUrl = process.env.LIVEKIT_URL;
    if (!apiKey || !apiSecret || !wsUrl) throw new Error("LiveKit not configured");

    const { userId, supabase } = context;

    // Banned users keep their JWT, so block at token issuance — otherwise
    // they could call the LiveKit SDK directly and publish to any room.
    const { data: ban } = await supabase
      .from("user_bans")
      .select("id, expires_at")
      .eq("user_id", userId)
      .or(`expires_at.is.null,expires_at.gt.${new Date().toISOString()}`)
      .maybeSingle();
    if (ban) throw new Error("Your account has been suspended.");

    const { data: profile } = await supabase
      .from("profiles")
      .select("display_name")
      .eq("id", userId)
      .maybeSingle();

    // Server-side host check: only the actual stream owner gets
    // LiveKit room admin/create grants. Never trust a client-supplied flag.
    const { data: stream } = await supabase
      .from("streams")
      .select("id, host_id, status")
      .eq("room_name", data.roomName)
      .maybeSingle();
    if (!stream) {
      const { data: stage, error } = await supabase.from("stage_rooms")
        .select("host_id,status").eq("livekit_room", data.roomName).maybeSingle();
      if (error || !stage) throw new Error("Room not found");
      const access = stageRoomAccess(stage, userId);
      if (!access.canJoin) throw new Error("Stage is not live");
      if (data.preview) {
        const identity = `${LIVE_PREVIEW_ID_PREFIX}${userId}_${crypto.randomUUID()}`;
        const at = new AccessToken(apiKey, apiSecret, { identity, name: "Preview", ttl: 60 });
        at.addGrant(previewGrant(data.roomName));
        return { token: await at.toJwt(), wsUrl, identity };
      }
      const at = new AccessToken(apiKey, apiSecret, { identity: userId, name: profile?.display_name || "Listener", ttl: 60 * 10 });
      at.addGrant({ room: data.roomName, roomJoin: true, canSubscribe: true, canPublishData: true,
        canPublish: access.canPublish, roomAdmin: access.isHost, roomCreate: access.isHost,
        canPublishSources: [TrackSource.MICROPHONE, TrackSource.CAMERA, TrackSource.SCREEN_SHARE, TrackSource.SCREEN_SHARE_AUDIO] });
      return { token: await at.toJwt(), wsUrl, identity: userId };
    }
    const isHost = stream.host_id === userId;
    if (!isHost && stream.status !== "live") throw new Error("Stream is not live");
    if (data.preview) {
      if (stream.status !== "live") throw new Error("Stream is not live");
      const identity = `${LIVE_PREVIEW_ID_PREFIX}${userId}_${crypto.randomUUID()}`;
      const at = new AccessToken(apiKey, apiSecret, { identity, name: "Preview", ttl: 60 });
      at.addGrant(previewGrant(data.roomName));
      return { token: await at.toJwt(), wsUrl, identity };
    }

    // The pass itself only lets the stream owner publish. Everyone else is
    // granted speaking rights after joining, from their current stage standing
    // (syncMyStagePublishing), so a pass kept from before a removal can never
    // be used to speak again.
    const canPublish = isHost;
    const allowCamera = isHost;

    const at = new AccessToken(apiKey, apiSecret, {
      identity: userId,
      name: profile?.display_name || "Guest",
      ttl: 60 * 10,
    });
    at.addGrant({
      room: data.roomName,
      roomJoin: true,
      canPublish,
      canPublishSources: allowCamera
        ? [
            TrackSource.MICROPHONE,
            TrackSource.CAMERA,
            TrackSource.SCREEN_SHARE,
            TrackSource.SCREEN_SHARE_AUDIO,
          ]
        : [TrackSource.MICROPHONE],
      canSubscribe: true,
      canPublishData: true,
      roomAdmin: isHost,
      roomCreate: isHost,
    });

    const token = await at.toJwt();

    // Bind participant state to a successful token issuance without ever
    // downgrading an existing speaker/host row. Re-tokening after promotion
    // must not kick the guest back to listener.
    if (stream?.host_id && stream.host_id !== userId) {
      const role = "listener";
      const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
      // resolve stream id from room_name
      const { data: streamRow } = await supabaseAdmin
        .from("streams")
        .select("id, status")
        .eq("room_name", data.roomName)
        .maybeSingle();
      if (streamRow?.id && streamRow.status === "live") {
        const { data: existingParticipant } = await supabaseAdmin
          .from("stage_participants")
          .select("stage_role")
          .eq("stream_id", streamRow.id)
          .eq("user_id", userId)
          .maybeSingle();
        if (!existingParticipant) {
          await supabaseAdmin
            .from("stage_participants")
            .insert({ stream_id: streamRow.id, user_id: userId, stage_role: role });
        }
      }
    }

    return { token, wsUrl, identity: userId };
  });

/** Current speaking standing of a non-owner on a stream: stage role, or an assigned freestyle artist. */
async function resolveStagePublishing(supabase: any, streamId: string, userId: string): Promise<{ canPublish: boolean; allowCamera: boolean }> {
  let canPublish = false;
  let allowCamera = false;
  const { data: sp } = await supabase
    .from("stage_participants")
    .select("stage_role, allow_camera")
    .eq("stream_id", streamId)
    .eq("user_id", userId)
    .maybeSingle();
  const role = sp?.stage_role as string | undefined;
  if (role === "host" || role === "co_host" || role === "speaker") {
    canPublish = true;
    allowCamera = !!sp?.allow_camera || role === "host" || role === "co_host";
  }
  // Freestyle artists: the two artists of a live battle or an accepted
  // matchup on this stream may publish camera + mic without a stage
  // promotion, so they can join their A/B video box.
  if (!allowCamera) {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const pair = `artist_a_id.eq.${userId},artist_b_id.eq.${userId}`;
    const [{ data: fb, error: battleError }, { data: fc, error: challengeError }] = await Promise.all([
      supabaseAdmin.from("freestyle_battles").select("id").eq("stream_id", streamId).eq("status", "live").or(pair).limit(1),
      supabaseAdmin.from("freestyle_challenges").select("id").eq("stream_id", streamId).in("status", ["accepted", "scheduled", "live"]).or(pair).limit(1),
    ]);
    if (!battleError && !challengeError && ((fb?.length ?? 0) > 0 || (fc?.length ?? 0) > 0)) { canPublish = true; allowCamera = true; }
  }
  return { canPublish, allowCamera };
}

/**
 * Called by the app right after it joins a room. Speaking rights are granted
 * here, from the caller's standing at this moment, and never by the pass.
 * `applied` is false when there was nothing to grant or the room has not
 * registered the caller yet (the app asks again).
 */
export const syncMyStagePublishing = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input) => z.object({ roomName: tokenInput.shape.roomName }).parse(input))
  .handler(async ({ data, context }): Promise<{ canPublish: boolean; applied: boolean }> => {
    const apiKey = process.env.LIVEKIT_API_KEY;
    const apiSecret = process.env.LIVEKIT_API_SECRET;
    const wsUrl = process.env.LIVEKIT_URL;
    if (!apiKey || !apiSecret || !wsUrl) throw new Error("LiveKit not configured");
    const { userId, supabase } = context;
    const denied = { canPublish: false, applied: false };

    const { data: stream } = await supabase
      .from("streams").select("id, host_id, status").eq("room_name", data.roomName).maybeSingle();
    // Standalone stages and the stream owner are covered by their own pass.
    if (!stream) return denied;
    if (stream.host_id === userId) return { canPublish: true, applied: false };
    if (stream.status !== "live") return denied;

    const { data: ban } = await supabase
      .from("user_bans").select("id")
      .eq("user_id", userId)
      .or(`expires_at.is.null,expires_at.gt.${new Date().toISOString()}`)
      .maybeSingle();
    if (ban) return denied;

    const standing = await resolveStagePublishing(supabase, stream.id, userId);
    if (!standing.canPublish) return denied;

    const { RoomServiceClient } = await import("livekit-server-sdk");
    const service = new RoomServiceClient(wsUrl.replace(/^wss:/, "https:").replace(/^ws:/, "http:"), apiKey, apiSecret);
    try {
      await service.updateParticipant(data.roomName, userId, undefined, {
        canPublish: true,
        canSubscribe: true,
        canPublishData: true,
        canPublishSources: standing.allowCamera
          ? [TrackSource.MICROPHONE, TrackSource.CAMERA, TrackSource.SCREEN_SHARE, TrackSource.SCREEN_SHARE_AUDIO]
          : [TrackSource.MICROPHONE],
      });
      return { canPublish: true, applied: true };
    } catch (e: any) {
      if (!/not.*found|404/i.test(String(e?.message ?? e))) console.warn("[stage] speaking rights could not be applied", e?.message ?? e);
      return { canPublish: true, applied: false };
    }
  });

// Public guest token (no auth required) — used by /stream/$room invite link
export const getGuestLiveKitToken = createServerFn({ method: "POST" })
  .inputValidator((input) =>
    z.object({
      roomName: z.string().min(1).max(128).regex(/^[a-zA-Z0-9_-]+$/),
      displayName: z.string().min(1).max(80),
    }).parse(input),
  )
  .handler(async ({ data }) => {
    const apiKey = process.env.LIVEKIT_API_KEY;
    const apiSecret = process.env.LIVEKIT_API_SECRET;
    const wsUrl = process.env.LIVEKIT_URL;
    if (!apiKey || !apiSecret || !wsUrl) throw new Error("LiveKit not configured");

    // Only mint guest tokens for rooms backed by a currently-live stream.
    // Guests are listener-only — publishing requires an authenticated account
    // with stage_participants standing (see getLiveKitToken).
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: streamRow } = await supabaseAdmin
      .from("streams")
      .select("status")
      .eq("room_name", data.roomName)
      .maybeSingle();
    if (!streamRow || streamRow.status !== "live") {
      throw new Error("Stream is not live");
    }

    const identity = `guest_${crypto.randomUUID()}`;
    const at = new AccessToken(apiKey, apiSecret, {
      identity,
      name: data.displayName,
      ttl: 60 * 10,
    });
    at.addGrant({
      room: data.roomName,
      roomJoin: true,
      // Unauthenticated guests are listener-only. Speaking/publishing
      // requires sign-in so the host can identify, moderate, and remove
      // participants. Prevents anonymous audio/video/screen-share injection.
      canPublish: false,
      canSubscribe: true,
      canPublishData: true,
    });
    const token = await at.toJwt();
    return { token, wsUrl, identity };
  });