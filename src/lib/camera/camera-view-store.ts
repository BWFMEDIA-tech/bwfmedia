import { useSyncExternalStore } from "react";

export type CameraOrientation = "portrait" | "landscape";
type State = { orientation: CameraOrientation; zoom: number };
let state: State = { orientation: "portrait", zoom: 1 };
const listeners = new Set<() => void>();

export function setCameraView(patch: Partial<State>) {
  state = { ...state, ...patch };
  listeners.forEach((l) => l());
}
export function getCameraView() { return state; }
export function useCameraView(): State {
  return useSyncExternalStore(
    (l) => { listeners.add(l); return () => listeners.delete(l); },
    () => state,
    () => state,
  );
}

export const ZOOM_MIN = 1;
export const DIGITAL_ZOOM_MAX = 3;
export function clampZoom(z: number, max: number) {
  return Math.round(Math.min(max, Math.max(ZOOM_MIN, z)) * 10) / 10;
}
/** Horizontal swipe: right zooms in, left zooms out, proportional to distance. */
export function zoomFromSwipe(start: number, dx: number, max: number) {
  return clampZoom(start * Math.exp(dx * 0.006), max);
}
