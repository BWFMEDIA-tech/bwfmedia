import { describe, expect, it } from "vitest";
import { dockSlideState, dockPullHeight } from "./dock-slide";
describe("dock slide direction", () => {
  it("hides on a downward slide", () => expect(dockSlideState(24, false)).toBe(true));
  it("reveals on an upward slide", () => expect(dockSlideState(-24, true)).toBe(false));
  it("ignores small movements", () => { expect(dockSlideState(23, false)).toBe(false); expect(dockSlideState(-23, true)).toBe(true); });
  it("follows a downward pull while open", () => expect(dockPullHeight(40, false, 120)).toBe(80));
  it("follows an upward pull while hidden", () => expect(dockPullHeight(-40, true, 120)).toBe(40));
  it("bounds a pull to the full player height", () => { expect(dockPullHeight(200, false, 120)).toBe(0); expect(dockPullHeight(-200, true, 120)).toBe(120); });
});