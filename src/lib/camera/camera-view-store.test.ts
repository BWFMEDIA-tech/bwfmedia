import { describe, expect, it } from "vitest";
import { clampZoom, zoomFromSwipe } from "./camera-view-store";
describe("camera zoom gestures", () => {
  it("swipe right zooms in", () => expect(zoomFromSwipe(1, 120, 3)).toBeGreaterThan(1.5));
  it("swipe left zooms out but never below 1.0x", () => expect(zoomFromSwipe(2, -400, 3)).toBe(1));
  it("never exceeds the camera maximum", () => expect(clampZoom(9, 3)).toBe(3));
});
