import { describe, expect, it } from "vitest";
import { getRankFromXp, getRankProgress } from "./ranks";

describe("current artist badge", () => {
  it.each([
    [0, "bronze"],
    [1999, "bronze"],
    [2000, "silver"],
    [5000, "gold"],
    [10000, "diamond"],
    [25000, "platinum"],
    [50000, "superstar"],
    [100000, "legend"],
  ])("selects only the existing current rank for %i XP", (xp, key) => {
    expect(getRankFromXp(Number(xp)).key).toBe(key);
  });
});

describe("next achievement progress", () => {
  it("fills the next badge halfway from left to right at half the current tier", () => {
    expect(getRankProgress(1000)).toMatchObject({ next: { key: "silver" }, percent: 50 });
  });
  it("resets progress toward the following badge after earning a rank", () => {
    expect(getRankProgress(2000)).toMatchObject({ next: { key: "gold" }, percent: 0 });
  });
  it("does not show a next badge at the highest rank", () => {
    expect(getRankProgress(100000)).toEqual({ next: null, percent: 100 });
  });
});