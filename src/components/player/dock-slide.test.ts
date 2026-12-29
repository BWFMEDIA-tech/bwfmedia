import { describe, expect, it } from "vitest";
import { dockSlideState } from "./dock-slide";
describe("dock slide direction", () => {
  it("hides on a downward slide", () => expect(dockSlideState(24, false)).toBe(true));
  it("reveals on an upward slide", () => expect(dockSlideState(-24, true)).toBe(false));
  it("ignores small movements", () => { expect(dockSlideState(23, false)).toBe(false); expect(dockSlideState(-23, true)).toBe(true); });
});