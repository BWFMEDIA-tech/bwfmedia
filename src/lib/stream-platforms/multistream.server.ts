import { EgressClient, EncodingOptionsPreset, StreamOutput, StreamProtocol } from "livekit-server-sdk";
import { supabaseAdmin } from "@/integrations/supabase/client.server";
import { getPlatform, isStreamPlatformKey, type StreamPlatformKey } from "./registry";
import {
  buildRtmpTarget,
  isManualRtmpPlatform,
  normalizeRtmpUrl,
  safeDestinationError,
  statusFromEgress,
  type DestinationStatus,
} from "./rtmp";

function egressClient(): EgressClient {
  const key = process.env["LIVEKIT_API_KEY"];
  const secret = process.env["LIVEKIT_API_SECRET"];
  const url = process.env["LIVEKIT_URL"];
  if (!key || !secret || !url) throw new Error("Media outputs are not configured");
  return new EgressClient(url.replace(/^wss:/, "https:").replace(/^ws:/, "http:"), key, secret, { requestTimeout: 15_000 });
}

type DestinationRow = {
  id: string;
  platform: string;
  status: string;
  error_message: string | null;
  egress_id: string | null;
  started_at: string | null;
};

async function updateDestination(id: string, values: Record<string, unknown>) {
  const { error } = await supabaseAdmin
    .from("stream_destinations")
    .update({ ...values, updated_at: new Date().toISOString() })
    .eq("id", id);
  if (error) throw new Error("Could not update destination status");
}

export async function startStreamDestinations(input: {
  streamId: string;
  userId: string;
  roomName: string;
  platforms: StreamPlatformKey[];
}) {
  const now = new Date().toISOString();
  const { error: upsertError } = await supabaseAdmin.from("stream_destinations").upsert(
    input.platforms.map((platform) => ({
      stream_id: input.streamId,
      user_id: input.userId,
      platform,
      status: "pending",
    })),
    { onConflict: "stream_id,platform", ignoreDuplicates: true },
  );
  if (upsertError) throw new Error("Could not save stream destinations");

  const { data: destinationData, error: destinationError } = await supabaseAdmin
    .from("stream_destinations")
    .select("id, platform, status, error_message, egress_id, started_at")
    .eq("stream_id", input.streamId)
    .eq("user_id", input.userId)
    .in("platform", input.platforms);
  if (destinationError) throw new Error("Could not load stream destinations");
  const destinations = (destinationData ?? []) as DestinationRow[];
  const manualPlatforms = input.platforms.filter(isManualRtmpPlatform);

  const { data: connectionData, error: connectionError } = await supabaseAdmin
    .from("stream_platform_connections")
    .select("id, platform")
    .eq("user_id", input.userId)
    .in("platform", manualPlatforms.length ? manualPlatforms : ["kick"]);
  if (connectionError) throw new Error("Could not load platform connections");
  const connections = connectionData ?? [];
  const connectionIds = connections.map((connection) => connection.id);
  const { data: credentialData, error: credentialError } = connectionIds.length
    ? await supabaseAdmin
        .from("stream_platform_credentials")
        .select("connection_id, rtmp_url, rtmp_key")
        .in("connection_id", connectionIds)
    : { data: [], error: null };
  if (credentialError) throw new Error("Could not load platform credentials");
  const credentials = new Map(
    connections.map((connection) => [
      connection.platform,
      (credentialData ?? []).find((credential) => credential.connection_id === connection.id),
    ]),
  );

  await Promise.all(
    destinations.map(async (destination) => {
      const platform = destination.platform;
      if (!isStreamPlatformKey(platform)) return;
      if (!isManualRtmpPlatform(platform) || !getPlatform(platform)?.supportsBroadcast) {
        await updateDestination(destination.id, {
          status: "failed",
          error_message: "This platform connection does not include RTMP output. Tunevio is still live.",
          ended_at: now,
        });
        return;
      }

      const saved = credentials.get(platform);
      if (!saved?.rtmp_url || !saved.rtmp_key) {
        await updateDestination(destination.id, {
          status: "failed",
          error_message: safeDestinationError(platform, "credentials"),
          ended_at: now,
        });
        return;
      }

      try {
        const rtmpUrl = normalizeRtmpUrl(platform, saved.rtmp_url);
        if (destination.egress_id && ["failed", "disconnected", "ended"].includes(destination.status)) {
          await egressClient().stopEgress(destination.egress_id).catch(() => undefined);
        }
        const output = new StreamOutput({
          protocol: StreamProtocol.RTMP,
          urls: [buildRtmpTarget(rtmpUrl, saved.rtmp_key)],
        });
        const info = await egressClient().startRoomCompositeEgress(input.roomName, output, {
          layout: "speaker",
          encodingOptions:
            platform === "instagram"
              ? EncodingOptionsPreset.PORTRAIT_H264_720P_30
              : EncodingOptionsPreset.H264_720P_30,
        });
        const status = statusFromEgress(info.status);
        await updateDestination(destination.id, {
          egress_id: info.egressId,
          status,
          error_message: null,
          started_at: status === "live" ? now : null,
          ended_at: status === "ended" ? now : null,
        });
      } catch {
        await updateDestination(destination.id, {
          status: "failed",
          error_message: safeDestinationError(platform),
          ended_at: now,
        });
      }
    }),
  );
}

export async function syncStreamDestinations(streamId: string, roomName: string) {
  const { data, error } = await supabaseAdmin
    .from("stream_destinations")
    .select("id, platform, status, error_message, egress_id, started_at")
    .eq("stream_id", streamId)
    .not("egress_id", "is", null)
    .in("status", ["pending", "live", "disconnected"]);
  if (error || !data?.length) return;
  const destinations = data as DestinationRow[];

  let infos;
  try {
    infos = await egressClient().listEgress({ roomName });
  } catch {
    return;
  }
  await Promise.all(
    destinations.map(async (destination) => {
      const info = infos.find((candidate) => candidate.egressId === destination.egress_id);
      if (!info || !isStreamPlatformKey(destination.platform)) return;
      const status = statusFromEgress(info.status);
      const failed = status === "failed" || status === "disconnected";
      const errorMessage = failed ? safeDestinationError(destination.platform, "sync") : null;
      if (
        status === destination.status &&
        errorMessage === destination.error_message &&
        (status !== "live" || destination.started_at)
      ) return;
      const values: Record<string, unknown> = { status, error_message: errorMessage };
      if (status === "live" && !destination.started_at) values["started_at"] = new Date().toISOString();
      if (["failed", "disconnected", "ended"].includes(status)) values["ended_at"] = new Date().toISOString();
      await updateDestination(destination.id, values);
    }),
  );
}

export async function stopDestinationsForStream(streamId: string) {
  const { data, error } = await supabaseAdmin
    .from("stream_destinations")
    .select("id, platform, status, error_message, egress_id, started_at")
    .eq("stream_id", streamId)
    .neq("status", "ended");
  if (error || !data?.length) return;
  const now = new Date().toISOString();
  await Promise.all(
    (data as DestinationRow[]).map(async (destination) => {
      let status: DestinationStatus = "ended";
      let errorMessage: string | null = null;
      if (destination.egress_id) {
        try {
          await egressClient().stopEgress(destination.egress_id);
        } catch {
          status = "disconnected";
          if (isStreamPlatformKey(destination.platform)) {
            errorMessage = safeDestinationError(destination.platform, "sync");
          }
        }
      }
      await updateDestination(destination.id, {
        status,
        error_message: errorMessage,
        ended_at: now,
      });
    }),
  );
}
