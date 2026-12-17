import { createElement } from "react";
import { act, create, type ReactTestRenderer } from "react-test-renderer";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { NativeLaunchReveal, shouldShowLaunchReveal } from "./NativeLaunchReveal";

let renderer: ReactTestRenderer | undefined;
let reducedMotion = false;
beforeEach(() => {
  vi.useFakeTimers();
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  reducedMotion = false;
  vi.stubGlobal("window", {
    setTimeout, clearTimeout,
    matchMedia: () => ({ matches: reducedMotion, addEventListener: vi.fn(), removeEventListener: vi.fn() }),
  });
});
afterEach(async () => {
  await act(async () => renderer?.unmount());
  renderer = undefined;
  vi.useRealTimers();
  vi.unstubAllGlobals();
});
async function open() { await act(async () => { renderer = create(createElement(NativeLaunchReveal)); }); }

describe("native launch reveal", () => {
  it("never covers the website with the intro", () => {
    expect(shouldShowLaunchReveal(false)).toBe(false);
  });
  it("keeps native launch available across navigation", () => {
    expect(shouldShowLaunchReveal(true)).toBe(true);
  });
  it("does not mount an intro until the platform is detected", () => {
    expect(shouldShowLaunchReveal(null)).toBe(false);
  });
  it("dismisses at 1.5 seconds without waiting for media or sign-in", async () => {
    await open();
    await act(async () => { vi.advanceTimersByTime(1499); });
    expect(renderer?.toJSON()).not.toBeNull();
    await act(async () => { vi.advanceTimersByTime(1); });
    expect(renderer?.toJSON()).toBeNull();
  });
  it("allows an immediate tap to dismiss", async () => {
    await open();
    await act(async () => renderer?.root.findByType("button").props["onClick"]());
    expect(renderer?.toJSON()).toBeNull();
  });
  it("keeps the static intro visible for 1.5 seconds with reduced motion", async () => {
    reducedMotion = true;
    await open();
    expect(renderer?.toJSON()).not.toBeNull();
    await act(async () => { vi.advanceTimersByTime(1499); });
    expect(renderer?.toJSON()).not.toBeNull();
    await act(async () => { vi.advanceTimersByTime(1); });
    expect(renderer?.toJSON()).toBeNull();
  });
  it("does not replay when the shell rerenders during navigation or resume", async () => {
    await open();
    await act(async () => { vi.advanceTimersByTime(1500); });
    await act(async () => renderer?.update(createElement(NativeLaunchReveal)));
    expect(renderer?.toJSON()).toBeNull();
  });
  it("dismisses immediately if the logo is unavailable", async () => {
    await open();
    await act(async () => renderer?.root.findByType("img").props["onError"]());
    expect(renderer?.toJSON()).toBeNull();
  });
});