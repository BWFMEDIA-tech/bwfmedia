import type { StreamPlatformKey } from "./registry";

export type ManualRtmpPlatform = Extract<StreamPlatformKey, "kick" | "instagram" | "x">;
export type DestinationStatus = "pending" | "live" | "failed" | "disconnected" | "ended";

export const DEFAULT_RTMP_URLS: Record<ManualRtmpPlatform, string> = {
  kick: "rtmps://fa723fc1b171.global-contribute.live-video.net:443/app/",
  instagram: "rtmps://live-upload.instagram.com:443/rtmp/",
  x: "rtmps://ingest.pscp.tv:443/x/",
};

export function isManualRtmpPlatform(platform: string): platform is ManualRtmpPlatform {
  return platform === "kick" || platform === "instagram" || platform === "x";
}

/** Validate provider-owned ingest hosts so saved credentials cannot turn the
 * media relay into a proxy to an arbitrary internal or third-party address. */
export function normalizeRtmpUrl(platform: ManualRtmpPlatform, value: string): string {
  let url: URL;
  try {
    url = new URL(value.trim());
  } catch {
    throw new Error("Enter the RTMP or RTMPS URL supplied by the platform.");
  }
  const secure = url.protocol === "rtmps:";
  if (!secure && url.protocol !== "rtmp:") {
    throw new Error("Only RTMP or RTMPS stream URLs are supported.");
  }
  if (platform === "instagram" && !secure) {
    throw new Error("Instagram Live Producer requires its RTMPS stream URL.");
  }
  if (url.username || url.password || url.search || url.hash) {
    throw new Error("Enter only the stream URL; put the stream key in its own field.");
  }
  const port = url.port || (secure ? "443" : "1935");
  if (!["80", "443", "1935"].includes(port)) {
    throw new Error("The stream URL uses an unsupported port.");
  }
  const host = url.hostname.toLowerCase();
  const path = url.pathname.replace(/\/+$/, "");
  const validHost =
    platform === "instagram"
      ? host === "live-upload.instagram.com" && path === "/rtmp"
      : platform === "kick"
        ? host.endsWith(".global-contribute.live-video.net") && path === "/app"
        : (host === "pscp.tv" || host.endsWith(".pscp.tv")) && path === "/x";
  if (!validHost) {
    throw new Error(`Use the exact ${platform === "x" ? "X Media Studio" : platform === "kick" ? "Kick" : "Instagram Live Producer"} stream URL.`);
  }
  return `${url.protocol}//${url.host}${path}/`;
}

/** The combined target exists only inside the server relay. Never log or return it. */
export function buildRtmpTarget(rtmpUrl: string, streamKey: string): string {
  return `${rtmpUrl.replace(/\/+$/, "")}/${streamKey.replace(/^\/+/, "")}`;
}

export function statusFromEgress(status: number): DestinationStatus {
  switch (status) {
    case 1:
      return "live";
    case 3:
      return "ended";
    case 4:
    case 6:
      return "failed";
    case 5:
      return "disconnected";
    default:
      return "pending";
  }
}

export function safeDestinationError(platform: StreamPlatformKey, kind: "connect" | "credentials" | "sync" = "connect"): string {
  const label = platform === "instagram" ? "Instagram Live" : platform === "x" ? "X" : platform === "kick" ? "Kick" : platform;
  if (kind === "credentials") return `Connect ${label} with a fresh RTMP URL and stream key.`;
  if (kind === "sync") return `${label} stopped responding. Check the platform and reconnect before the next broadcast.`;
  return `${label} could not connect. Check its broadcast setup, RTMP URL, and stream key. Tunevio is still live.`;
}
