import { describe, it, expect } from "vitest";
import { getPlanTrialDays } from "./trial";
describe("plan trials", () => {
  it("label plan 30 days", () => expect(getPlanTrialDays("label_plan")).toBe(30));
  it("artist pro 30 days", () => expect(getPlanTrialDays("artist_pro")).toBe(30));
  it("listener 7 days", () => expect(getPlanTrialDays("listener_premium")).toBe(7));
  it("starter none", () => expect(getPlanTrialDays("artist_starter")).toBe(0));
});
import { perksFor } from "./entitlements";
describe("admin label access", () => {
  it("admins get the label panel with no subscription", () => expect(perksFor([], true)).toContain("label_panel"));
  it("non-admins without a plan do not", () => expect(perksFor([], false)).not.toContain("label_panel"));
});
