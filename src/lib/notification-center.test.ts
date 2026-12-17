import { describe, expect, it } from "vitest";
import { cleanSearchTerm, groupNotifications, matchesSearch, matchesSection, notificationGroup, notificationKind } from "./notification-center";

const now = new Date(2026, 11, 16, 21, 30);
const at = (day: number, hour: number) => new Date(2026, 11, day, hour, 0).toISOString();

describe("notification date groups", () => {
  it("puts anything from the current calendar day under Today", () => {
    expect(notificationGroup(at(16, 0), now)).toBe("today");
  });
  it("puts the previous calendar day under Yesterday, even when under 24 hours old", () => {
    expect(notificationGroup(at(15, 23), now)).toBe("yesterday");
  });
  it("puts older days under Earlier", () => {
    expect(notificationGroup(at(14, 23), now)).toBe("earlier");
  });
  it("keeps every notification in exactly one group and in the given order", () => {
    const groups = groupNotifications([{ created_at: at(16, 9) }, { created_at: at(16, 8) }, { created_at: at(15, 9) }, { created_at: at(1, 9) }], now);
    expect([groups.today.length, groups.yesterday.length, groups.earlier.length]).toEqual([2, 1, 1]);
    expect(groups.today[0]?.created_at).toBe(at(16, 9));
  });
});

describe("notification sections", () => {
  it("sorts existing notification types into their sections", () => {
    expect(notificationKind("live_stream_started")).toBe("live");
    expect(notificationKind("announcement_event")).toBe("announcement");
    expect(notificationKind("battle_challenge")).toBe("activity");
    expect(notificationKind("nfc_order_shipped")).toBe("system");
  });
  it("shows every type under All and only matching types elsewhere", () => {
    expect(matchesSection("battle_challenge", "all")).toBe(true);
    expect(matchesSection("battle_challenge", "live")).toBe(false);
    expect(matchesSection("announcement_update", "announcements")).toBe(true);
  });
});

describe("notification search", () => {
  it("searches titles and descriptions without case sensitivity", () => {
    expect(matchesSearch({ title: "LIVE NOW: TUNEVIO", body: null }, "tunevio")).toBe(true);
    expect(matchesSearch({ title: "Update", body: "Battle starts at 8" }, "BATTLE")).toBe(true);
    expect(matchesSearch({ title: "Update", body: null }, "battle")).toBe(false);
  });
  it("removes filter syntax from the search term", () => {
    expect(cleanSearchTerm("live),user_id.neq.(x%")).toBe("live user_id neq x");
  });
});
