import { describe, expect, it } from "vitest";
import { arrangeMicDrops, formatMicDropCount, isMicDropVideo, micDropAge, type MicDropItem } from "./mic-drops";
import { VIDEO_TYPES, reviewOutcome } from "./video-moderation";

const item = (id: string, over: Partial<MicDropItem>): MicDropItem => ({
  id, title: `${id} freestyle`, artist_name: id, artist_public_id: null, thumbnail_path: null,
  storage_path: `u/${id}.mp4`, created_at: "2026-12-01T00:00:00Z", likes: 0, recent_likes: 0, ...over,
});
const rows = [
  item("old", { created_at: "2026-10-01T00:00:00Z", likes: 9, recent_likes: 0 }),
  item("mid", { created_at: "2026-11-01T00:00:00Z", likes: 3, recent_likes: 3 }),
  item("new", { created_at: "2026-12-10T00:00:00Z", likes: 1, recent_likes: 1, artist_name: "Yung Wave" }),
];
const ids = (list: MicDropItem[]) => list.map(r => r.id);

describe("Mic Drop Gallery", () => {
  it("only lists videos marked as a Mic Drop, and artists can choose that type", () => {
    expect(isMicDropVideo({ video_type: "mic_drop" })).toBe(true);
    expect(isMicDropVideo({ video_type: "official_music_video" })).toBe(false);
    expect(isMicDropVideo({ video_type: null })).toBe(false);
    expect(VIDEO_TYPES.some(t => t.key === "mic_drop")).toBe(true);
  });
  it("only approval publishes a submission", () => {
    expect(reviewOutcome("approve").is_published).toBe(true);
    for (const action of ["reject", "request_changes", "remove"] as const) expect(reviewOutcome(action).is_published).toBe(false);
  });
  it("sorts by newest, oldest and most likes", () => {
    expect(ids(arrangeMicDrops(rows, { tab: "latest" }))).toEqual(["new", "mid", "old"]);
    expect(ids(arrangeMicDrops(rows, { tab: "latest", sort: "oldest" }))).toEqual(["old", "mid", "new"]);
    expect(ids(arrangeMicDrops(rows, { tab: "latest", sort: "most_likes" }))).toEqual(["old", "mid", "new"]);
  });
  it("trending leaves out videos with no recent likes", () => {
    expect(ids(arrangeMicDrops(rows, { tab: "trending" }))).toEqual(["mid", "new"]);
  });
  it("searches artist names and titles", () => {
    expect(ids(arrangeMicDrops(rows, { tab: "latest", q: "  yung " }))).toEqual(["new"]);
    expect(ids(arrangeMicDrops(rows, { tab: "latest", q: "old free" }))).toEqual(["old"]);
    expect(arrangeMicDrops(rows, { tab: "latest", q: "nobody" })).toEqual([]);
  });
  it("shows real counts and ages", () => {
    expect(formatMicDropCount(987)).toBe("987");
    expect(formatMicDropCount(1240)).toBe("1.2K");
    expect(formatMicDropCount(2000)).toBe("2K");
    const now = Date.parse("2026-12-17T12:00:00Z");
    expect(micDropAge("2026-12-17T01:00:00Z", now)).toBe("Today");
    expect(micDropAge("2026-12-15T12:00:00Z", now)).toBe("2 days ago");
    expect(micDropAge("2026-12-03T12:00:00Z", now)).toBe("2 weeks ago");
  });
});
