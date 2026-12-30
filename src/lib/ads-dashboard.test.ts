import { describe, expect, it } from "vitest";
import { adsWindow, mergeDaily, metaSignups, ratio } from "./ads-dashboard";

describe("ads dashboard maths", () => {
  it("builds the window in the ad account's time zone, not UTC", () => {
    // 03:00 UTC on Dec 31 is still Dec 30 in Chicago.
    const w = adsWindow(new Date("2026-12-31T03:00:00Z"), 7, "America/Chicago");
    expect(w.until).toBe("2026-12-30");
    expect(w.since).toBe("2026-12-24");
    expect(w.dates).toHaveLength(7);
  });

  it("never adds Meta's overlapping sign-up names together", () => {
    expect(metaSignups([
      { action_type: "complete_registration", value: "3" },
      { action_type: "offsite_conversion.fb_pixel_complete_registration", value: "3" },
      { action_type: "link_click", value: "40" },
    ])).toBe(3);
    expect(metaSignups([{ action_type: "link_click", value: "40" }])).toBe(0);
    expect(metaSignups(undefined)).toBe(0);
  });

  it("reports a rate as unknown, not zero, when there is nothing to divide by", () => {
    expect(ratio(0, 0)).toBeNull();
    expect(ratio(5, 200)).toBe(0.025);
  });

  it("adds both platforms per day and keeps unserved days at zero", () => {
    const merged = mergeDaily(
      ["2026-12-29", "2026-12-30"],
      [{ date: "2026-12-30", impressions: 100, clicks: 4, spend: 1.5, signups: 1 }],
      [{ date: "2026-12-30", impressions: 50, clicks: 1, spend: 0.5, signups: 0 }],
    );
    expect(merged).toEqual([
      { date: "2026-12-29", impressions: 0, clicks: 0, spend: 0, signups: 0 },
      { date: "2026-12-30", impressions: 150, clicks: 5, spend: 2, signups: 1 },
    ]);
  });
});
