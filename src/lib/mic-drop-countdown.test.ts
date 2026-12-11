import { describe, expect, it } from "vitest";
import { micDropCountdown } from "./mic-drop-countdown";

describe("Mic Drop live event countdown", () => {
  const event = "2026-12-10T00:00:00Z";
  it("counts days, hours, minutes and seconds to the preset event", () => {
    expect(micDropCountdown(event, Date.parse("2026-12-08T21:56:55Z")))
      .toEqual({ days: 1, hours: 2, minutes: 3, seconds: 5, reached: false });
  });
  it("updates with elapsed wall time rather than accumulated timer ticks", () => {
    const now = Date.parse("2026-12-09T23:59:50Z");
    expect(micDropCountdown(event, now)?.seconds).toBe(10);
    expect(micDropCountdown(event, now + 7000)?.seconds).toBe(3);
  });
  it("stops at zero when the scheduled event time is reached", () => {
    expect(micDropCountdown(event, Date.parse(event) + 5000))
      .toEqual({ days: 0, hours: 0, minutes: 0, seconds: 0, reached: true });
  });
  it("does not show invented timing for an invalid schedule", () => {
    expect(micDropCountdown("invalid", 0)).toBeNull();
  });
});