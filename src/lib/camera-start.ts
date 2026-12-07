import type { LocalParticipant } from "livekit-client";

/** Browser camera errors that a gentler retry or another camera can recover from. */
export function isCameraBusyError(error: unknown): boolean {
  const text = error instanceof Error ? `${error.name} ${error.message}` : String(error ?? "");
  return /NotReadable|TrackStart|Overconstrained|AbortError|could not start video source|starting videoinput failed|video source/i.test(text);
}

/**
 * Turn the camera on, recovering from "Could not start video source":
 * 1) default camera, 2) lower resolution, 3) each other connected camera.
 */
export async function enableCameraWithFallback(participant: LocalParticipant): Promise<void> {
  try {
    await participant.setCameraEnabled(true);
    return;
  } catch (error) {
    if (!isCameraBusyError(error)) throw error;
    let last: unknown = error;
    await participant.setCameraEnabled(false).catch(() => undefined);
    await new Promise((r) => setTimeout(r, 400));
    try {
      await participant.setCameraEnabled(true, { resolution: { width: 640, height: 360, frameRate: 24 } });
      return;
    } catch (e) { last = e; }
    const devices = await navigator.mediaDevices?.enumerateDevices?.().catch(() => []) ?? [];
    for (const d of devices.filter((x) => x.kind === "videoinput" && x.deviceId)) {
      await participant.setCameraEnabled(false).catch(() => undefined);
      try {
        await participant.setCameraEnabled(true, { deviceId: d.deviceId, resolution: { width: 640, height: 360 } });
        return;
      } catch (e) { last = e; }
    }
    throw last;
  }
}

export const CAMERA_BUSY_MESSAGE =
  "Your camera is being used by another app or tab. Close other apps using the camera (Zoom, FaceTime, OBS, other browser tabs), then tap Camera again.";
