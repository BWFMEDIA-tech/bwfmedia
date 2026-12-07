import { describe, expect, it } from "vitest";
import { getRankFromXp } from "./ranks";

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