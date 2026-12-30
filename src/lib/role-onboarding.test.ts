import { describe, expect, it } from "vitest";
import { ROLE_ONBOARDING, onboardingDashboard, onboardingRoute, parseAccountType, pendingOnboarding } from "./role-onboarding";
import { TUNEVIO_PLANS } from "./tunevio-subscriptions.functions";

const NOW = Date.parse("2026-12-30T12:00:00Z");
const fresh = (type: string) => ({ created_at: "2026-12-30T10:00:00Z", user_metadata: { application: { account_type: type } } });

describe("role onboarding", () => {
  it("shows each role only its own existing plans", () => {
    expect(ROLE_ONBOARDING.listener.plans).toEqual(["listener_premium", "listener_fan_premium", "listener_student"]);
    expect(ROLE_ONBOARDING.artist.plans).toEqual(["artist_starter", "artist_pro"]);
    expect(ROLE_ONBOARDING.label.plans).toEqual(["label_plan"]);
    for (const cfg of Object.values(ROLE_ONBOARDING)) for (const id of cfg.plans) expect(TUNEVIO_PLANS[id]).toBeDefined();
  });

  it("gives hosts and DJs no plans step and sends them straight on", () => {
    expect(ROLE_ONBOARDING.host.plans).toEqual([]);
    expect(ROLE_ONBOARDING.dj.plans).toEqual([]);
    expect(onboardingRoute("host", ["host"])).toEqual({ to: "/stream-studio" });
    expect(onboardingRoute("dj", ["artist"])).toEqual({ to: "/artist-dashboard" });
    expect(onboardingRoute("dj", ["member"])).toEqual({ to: "/settings/verification" });
    expect(onboardingRoute("artist", [])).toEqual({ to: "/pricing", search: { for: "artist", welcome: true } });
  });

  it("lands each role on its dashboard", () => {
    expect(onboardingDashboard("listener", [])).toBe("/home");
    expect(onboardingDashboard("artist", [])).toBe("/artist-dashboard");
    expect(onboardingDashboard("host", ["host"])).toBe("/stream-studio");
    expect(onboardingDashboard("dj", ["artist"])).toBe("/artist-dashboard");
    expect(onboardingDashboard("label", ["artist"])).toBe("/labels");
  });

  it("sends unapproved hosts, DJs and labels to their application status", () => {
    for (const type of ["host", "dj", "label"] as const) expect(onboardingDashboard(type, ["member"])).toBe("/settings/verification");
  });

  it("only onboards newly registered members, once", () => {
    expect(pendingOnboarding(fresh("dj"), false, null, NOW)).toBe("dj");
    expect(pendingOnboarding(fresh("dj"), true, null, NOW)).toBeNull();
    expect(pendingOnboarding({ ...fresh("artist"), created_at: "2026-11-01T00:00:00Z" }, false, "artist", NOW)).toBeNull();
    expect(pendingOnboarding({ created_at: "2026-12-30T10:00:00Z", user_metadata: {} }, false, "label", NOW)).toBe("label");
    expect(pendingOnboarding(fresh("admin"), false, null, NOW)).toBeNull();
  });

  it("rejects unknown role values", () => {
    expect(parseAccountType("admin")).toBeNull();
    expect(parseAccountType("label")).toBe("label");
  });
});
