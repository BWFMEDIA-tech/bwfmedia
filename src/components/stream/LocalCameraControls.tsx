import { useCallback, useEffect, useRef, useState } from "react";
import { useLocalParticipant } from "@livekit/components-react";
import { LocalVideoTrack, Track } from "livekit-client";
import { Minus, Plus, RotateCw } from "lucide-react";
import { toast } from "sonner";
import { DigitalZoomProcessor } from "@/lib/camera/zoom-processor";
import { DIGITAL_ZOOM_MAX, clampZoom, getCameraView, setCameraView, useCameraView, zoomFromSwipe } from "@/lib/camera/camera-view-store";

type HwZoom = { min: number; max: number } | null;

function cameraTrack(lp: ReturnType<typeof useLocalParticipant>["localParticipant"]): LocalVideoTrack | null {
  const t = lp.getTrackPublication(Track.Source.Camera)?.track;
  return t instanceof LocalVideoTrack ? t : null;
}

/** Rotate + zoom overlay for the host's own live camera. Changes the outgoing stream. */
export function LocalCameraControls() {
  const { localParticipant, isCameraEnabled } = useLocalParticipant();
  const { orientation, zoom } = useCameraView();
  const [hw, setHw] = useState<HwZoom>(null);
  const [busy, setBusy] = useState(false);
  const procRef = useRef<DigitalZoomProcessor | null>(null);
  const max = hw ? Math.max(1, hw.max) : DIGITAL_ZOOM_MAX;

  const detect = useCallback(() => {
    const mst = cameraTrack(localParticipant)?.mediaStreamTrack;
    const caps = (mst?.getCapabilities?.() ?? {}) as { zoom?: { min: number; max: number } };
    setHw(caps.zoom && caps.zoom.max > caps.zoom.min ? { min: caps.zoom.min, max: caps.zoom.max } : null);
    return caps.zoom && caps.zoom.max > caps.zoom.min ? caps.zoom : null;
  }, [localParticipant]);

  const applyZoom = useCallback(async (next: number) => {
    const track = cameraTrack(localParticipant);
    if (!track) return;
    const hwCaps = detect();
    const value = clampZoom(next, hwCaps ? hwCaps.max : DIGITAL_ZOOM_MAX);
    setCameraView({ zoom: value });
    try {
      if (hwCaps) {
        await track.mediaStreamTrack.applyConstraints({ advanced: [{ zoom: Math.max(hwCaps.min, value) } as MediaTrackConstraintSet] });
        return;
      }
      if (!procRef.current && value > 1) {
        const proc = new DigitalZoomProcessor();
        proc.zoom = value;
        procRef.current = proc;
        await track.setProcessor(proc);
      } else if (procRef.current) {
        procRef.current.zoom = value;
      }
    } catch {
      toast.error("Zoom isn't available on this camera.");
    }
  }, [detect, localParticipant]);

  useEffect(() => { if (isCameraEnabled) detect(); else procRef.current = null; }, [detect, isCameraEnabled]);

  const rotate = async () => {
    const track = cameraTrack(localParticipant);
    if (!track || busy) return;
    const next = orientation === "portrait" ? "landscape" : "portrait";
    setBusy(true);
    try {
      const deviceId = track.mediaStreamTrack.getSettings().deviceId;
      const resolution = next === "landscape" ? { width: 1280, height: 720, frameRate: 30 } : { width: 720, height: 1280, frameRate: 30 };
      // restartTrack swaps the camera feed on the same publication: no reconnect, mic untouched.
      await track.restartTrack({ resolution, ...(deviceId ? { deviceId } : {}) });
      setCameraView({ orientation: next });
      try { if (next === "landscape") await (screen.orientation as any)?.lock?.("landscape"); else (screen.orientation as any)?.unlock?.(); } catch { /* lock unsupported; in-app layout switch still applies */ }
      const z = getCameraView().zoom;
      if (z > 1) await applyZoom(z);
    } catch {
      toast.error("Couldn't rotate the camera. Your live stream is still on.");
    } finally { setBusy(false); }
  };

  // Swipe (one finger) and pinch (two fingers) on the preview.
  const pointers = useRef(new Map<number, { x: number; y: number }>());
  const gesture = useRef<{ startZoom: number; startX: number; startDist: number } | null>(null);
  const onDown = (e: React.PointerEvent) => {
    (e.target as Element).setPointerCapture?.(e.pointerId);
    pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    const pts = [...pointers.current.values()];
    const dist = pts.length >= 2 ? Math.hypot(pts[0]!.x - pts[1]!.x, pts[0]!.y - pts[1]!.y) : 0;
    gesture.current = { startZoom: getCameraView().zoom, startX: e.clientX, startDist: dist };
  };
  const onMove = (e: React.PointerEvent) => {
    if (!pointers.current.has(e.pointerId) || !gesture.current) return;
    pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    const pts = [...pointers.current.values()];
    const g = gesture.current;
    if (pts.length >= 2 && g.startDist > 0) {
      const d = Math.hypot(pts[0]!.x - pts[1]!.x, pts[0]!.y - pts[1]!.y);
      void applyZoom(clampZoom(g.startZoom * (d / g.startDist), max));
    } else if (pts.length === 1) {
      void applyZoom(zoomFromSwipe(g.startZoom, e.clientX - g.startX, max));
    }
  };
  const onUp = (e: React.PointerEvent) => {
    pointers.current.delete(e.pointerId);
    gesture.current = pointers.current.size ? { startZoom: getCameraView().zoom, startX: [...pointers.current.values()][0]!.x, startDist: 0 } : null;
  };

  if (!isCameraEnabled) return null;
  return <>
    <div className="live-camera-gesture" aria-label="Swipe right to zoom in, left to zoom out" onPointerDown={onDown} onPointerMove={onMove} onPointerUp={onUp} onPointerCancel={onUp} />
    <span className="live-camera-zoom-level" aria-live="polite">{zoom.toFixed(1)}x{hw ? "" : " digital"}</span>
    <div className="live-camera-tools">
      <button type="button" onClick={() => void rotate()} disabled={busy} aria-label={orientation === "portrait" ? "Rotate to landscape" : "Rotate to portrait"}><RotateCw className="h-4 w-4" />Rotate</button>
      <button type="button" onClick={() => void applyZoom(zoom - 0.5)} aria-label="Zoom out"><Minus className="h-4 w-4" /></button>
      <input type="range" min={1} max={max} step={0.1} value={zoom} onChange={(e) => void applyZoom(Number(e.target.value))} aria-label="Camera zoom" />
      <button type="button" onClick={() => void applyZoom(zoom + 0.5)} aria-label="Zoom in"><Plus className="h-4 w-4" /></button>
    </div>
  </>;
}
