import { describe, expect, it, vi } from "vitest";
import { APP_ENTRY_SESSION_TIMEOUT_MS, appEntryDestination, readSignedInWithin } from "./app-entry";

describe("app opening destination", () => {
  it("opens Sign In for first-time signed-out native users", () => {
    expect(appEntryDestination(true, false, false)).toBe("/login");
  });
  it("preserves Home for signed-in native users", () => {
    expect(appEntryDestination(true, true, false)).toBe("/home");
  });
  it("keeps the public landing page for first-time website visitors", () => {
    expect(appEntryDestination(false, false, false)).toBeNull();
  });
  it("preserves website sign-in for returning signed-out account holders", () => {
    expect(appEntryDestination(false, false, true)).toBe("/login");
  });
  it("preserves Home for signed-in website visitors", () => {
    expect(appEntryDestination(false, true, true)).toBe("/home");
  });
});
describe("app opening never stalls on the session read", () => {
  it("reports a saved session", async () => {
    await expect(readSignedInWithin(() => Promise.resolve(true))).resolves.toBe(true);
  });
  it("continues as signed out when the session read fails", async () => {
    await expect(readSignedInWithin(() => Promise.reject(new Error("storage unavailable")))).resolves.toBe(false);
    await expect(readSignedInWithin(() => { throw new Error("blocked"); })).resolves.toBe(false);
  });
  it("continues as signed out at 1.5 seconds when the session read hangs", async () => {
    vi.useFakeTimers();
    try {
      expect(APP_ENTRY_SESSION_TIMEOUT_MS).toBe(1500);
      const result = readSignedInWithin(() => new Promise<boolean>(() => {}));
      const settled = vi.fn();
      void result.then(settled);
      await vi.advanceTimersByTimeAsync(1499);
      expect(settled).not.toHaveBeenCalled();
      await vi.advanceTimersByTimeAsync(1);
      await expect(result).resolves.toBe(false);
    } finally {
      vi.useRealTimers();
    }
  });
});
