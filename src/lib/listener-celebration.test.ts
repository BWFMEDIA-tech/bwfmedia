import { describe, expect, it } from "vitest";
import { claimCelebration, isActiveListenerConfirmation } from "./listener-celebration";

describe("listener celebrations", () => {
  for (const plan of ["listener_premium", "listener_fan_premium", "listener_student"]) {
    it(`celebrates only verified active or trialing ${plan}`, () => {
      expect(isActiveListenerConfirmation(plan, "active")).toBe(true);
      expect(isActiveListenerConfirmation(plan, "trialing")).toBe(true);
      for (const status of ["incomplete", "past_due", "unpaid", "canceled", "pending", ""]) {
        expect(isActiveListenerConfirmation(plan, status)).toBe(false);
      }
    });
  }
  it("does not give unrelated plans the listener celebration", () => {
    expect(isActiveListenerConfirmation("artist_pro", "active")).toBe(false);
    expect(isActiveListenerConfirmation("label_plan", "active")).toBe(false);
  });
  it("does not replay a celebration after revisiting or refreshing", () => {
    const entries = new Map<string, string>();
    const storage = { getItem: (key: string) => entries.get(key) ?? null, setItem: (key: string, value: string) => { entries.set(key, value); } };
    expect(claimCelebration(storage, "paid:first")).toBe(true);
    expect(claimCelebration(storage, "paid:first")).toBe(false);
    expect(claimCelebration(storage, "paid:second")).toBe(true);
  });
  it("skips celebration when replay protection cannot be stored", () => {
    expect(claimCelebration({ getItem: () => { throw new Error("blocked"); }, setItem: () => {} }, "paid:first")).toBe(false);
  });
});