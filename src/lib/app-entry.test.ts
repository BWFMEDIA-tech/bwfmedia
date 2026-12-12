import { describe, expect, it } from "vitest";
import { appEntryDestination } from "./app-entry";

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