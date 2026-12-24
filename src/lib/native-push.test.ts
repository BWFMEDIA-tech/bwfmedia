import { describe, expect, it, vi } from "vitest";
vi.mock("@tanstack/react-start", () => ({ createServerOnlyFn: (fn: unknown) => fn }));
import { nativePushPayload } from "./native-push.server";
import { pushAllowed } from "./web-push";

const notification = { id: "notification-id", title: "TUNEVIO", body: "New notification", link: "/notifications" };
describe("native iPhone unread badge", () => {
  it("sends one unread notification as 1", () => expect(nativePushPayload(notification, 1).aps.badge).toBe(1));
  it("sends ten unread notifications as 10", () => expect(nativePushPayload(notification, 10).aps.badge).toBe(10));
  it("clears the badge with zero unread", () => expect(nativePushPayload(notification, 0).aps.badge).toBe(0));
  it("does not allow external navigation from notifications", () => expect(nativePushPayload({ ...notification, link: "https://example.org" }, 1).link).toBe("/notifications"));
  it("blocks push without opt-in", () => expect(pushAllowed("new_follower", { push: false, follower_alerts: true, music_alerts: true, message_alerts: true, battle_alerts: true, live_alerts: true })).toBe(false));
  it("respects follower notification preferences", () => expect(pushAllowed("new_follower", { push: true, follower_alerts: false, music_alerts: true, message_alerts: true, battle_alerts: true, live_alerts: true })).toBe(false));
});