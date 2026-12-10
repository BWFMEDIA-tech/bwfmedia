import { describe, expect, it } from "vitest";
import { artistSignupCutoff, recentArtistSignups, discoverRecentArtists } from "./catalog-discovery";
import { onePerRelease } from "./home-feed-artists";

describe("recent artist discovery", () => {
  const now = Date.parse("2026-12-10T08:00:00Z");
  it("shows at most 12 recent artists on Discover without inventing missing accounts", () => {
    const artists = Array.from({ length: 15 }, (_, id) => ({ id }));
    expect(discoverRecentArtists(artists).map(a => a.id)).toEqual([0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11]);
    expect(discoverRecentArtists(artists.slice(0, 10))).toHaveLength(10);
  });
  it("includes the last 30 days, newest first, and excludes non-artists and future dates", () => {
    expect(artistSignupCutoff(now)).toBe("2026-11-10T08:00:00.000Z");
    const rows = [
      { id: "boundary", created_at: "2026-11-10T08:00:00Z" },
      { id: "old", created_at: "2026-11-10T07:59:59Z" },
      { id: "latest", created_at: "2026-12-10T07:59:59Z" },
      { id: "listener", created_at: "2026-12-10T08:00:00Z" },
      { id: "future", created_at: "2026-12-11T08:00:00Z" },
    ];
    expect(recentArtistSignups(rows, new Set(["boundary", "old", "latest", "future"]), now).map(r => r.id)).toEqual(["latest", "boundary"]);
  });
  it("keeps multiple distinct releases by the same artist", () => {
    expect(onePerRelease([
      { id: "single", artist_user_id: "a", cover_url: "single" },
      { id: "album", artist_user_id: "a", cover_url: "album" },
      { id: "album-track", artist_user_id: "a", cover_url: "album" },
    ]).map(r => r.id)).toEqual(["single", "album"]);
  });
});