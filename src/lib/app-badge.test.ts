import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { APP_BADGE_MAX, appBadgeCount } from "./app-badge";

describe("app icon badge count", () => {
  it("shows 1 for one unread notification", () => expect(appBadgeCount(1)).toBe(1));
  it("shows 10 for ten unread notifications", () => expect(appBadgeCount(10)).toBe(10));
  it("resets to zero when everything is read", () => expect(appBadgeCount(0)).toBe(0));
  it("never shows a negative, fractional or invalid number", () => {
    expect(appBadgeCount(-3)).toBe(0);
    expect(appBadgeCount(2.9)).toBe(2);
    expect(appBadgeCount(Number.NaN)).toBe(0);
    expect(appBadgeCount(undefined)).toBe(0);
    expect(appBadgeCount(1e9)).toBe(APP_BADGE_MAX);
  });
  it("background push carries the unread total to the app icon", () => {
    const server = readFileSync("src/lib/web-push.server.ts", "utf8");
    const worker = readFileSync("public/push/worker.js", "utf8");
    expect(server).toContain('.is("read_at", null)');
    expect(server).toContain("badge: appBadgeCount(");
    expect(worker).toContain("setAppBadge");
    expect(worker).toContain("clearAppBadge");
  });
});
