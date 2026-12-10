import { describe, expect, it } from "vitest";
import { onlyArtistTracks, newestArtistReleases } from "./home-feed-artists";

describe("onlyArtistTracks", () => {
  const artistIds = new Set(["artist-1", "artist-2"]);

  it("keeps only tracks whose uploader holds the artist role", () => {
    const rows = [
      { artist_user_id: "artist-1", title: "a" },
      { artist_user_id: "member-9", title: "b" },
      { artist_user_id: "artist-2", title: "c" },
    ];
    expect(onlyArtistTracks(rows, artistIds).map((r) => r.title)).toEqual(["a", "c"]);
  });

  it("drops tracks with no uploader id", () => {
    const rows = [{ artist_user_id: null, title: "x" }, { artist_user_id: "artist-1", title: "y" }];
    expect(onlyArtistTracks(rows, artistIds).map((r) => r.title)).toEqual(["y"]);
  });

  it("returns empty for null input", () => {
    expect(onlyArtistTracks(null, artistIds)).toEqual([]);
  });

  it("drops everything when the artist set is empty", () => {
    const rows = [{ artist_user_id: "someone" }];
    expect(onlyArtistTracks(rows, new Set())).toEqual([]);
  });
});

import { onlyWithArtwork, onePerRelease, onePerArtist } from "./home-feed-artists";
describe("release rules", () => {
  it("shows only one newest eligible profile song per artist in New Releases", () => {
    const rows = [
      { id: "older", artist_user_id: "a", cover_url: "album", created_at: "2026-12-01T00:00:00Z" },
      { id: "profile-upload", artist_user_id: "a", cover_url: "new-cover", created_at: "2026-12-10T00:00:00Z" },
      { id: "other-artist", artist_user_id: "b", cover_url: "cover", created_at: "2026-12-09T00:00:00Z" },
      { id: "listener", artist_user_id: "listener", cover_url: "cover", created_at: "2026-12-11T00:00:00Z" },
    ];
    expect(newestArtistReleases(rows, new Set(["a", "b"]), 30).map(r => r.id)).toEqual(["profile-upload", "other-artist"]);
  });
  it("hides songs without artwork", () => {
    expect(onlyWithArtwork([{ cover_url: "a" }, { cover_url: null }, { cover_url: " " }])).toHaveLength(1);
  });
  it("shows an album once and each single once", () => {
    const rows = [
      { id: 1, artist_user_id: "x", cover_url: "album" },
      { id: 2, artist_user_id: "x", cover_url: "album" },
      { id: 3, artist_user_id: "x", cover_url: "single" },
    ];
    expect(onePerRelease(rows).map((r) => r.id)).toEqual([1, 3]);
  });
  it("shows only the newest release from each artist", () => {
    const rows = [
      { id: 1, artist_user_id: "x" },
      { id: 2, artist_user_id: "x" },
      { id: 3, artist_user_id: "y" },
      { id: 4, artist_user_id: "x" },
    ];
    expect(onePerArtist(rows).map((r) => r.id)).toEqual([1, 3]);
  });
  it("drops rows with no artist id", () => {
    expect(onePerArtist([{ id: 1, artist_user_id: null }, { id: 2, artist_user_id: "x" }])).toHaveLength(1);
  });
});

import { mixArtists } from "./home-feed-artists";
describe("mixArtists", () => {
  it("caps each artist at two songs and alternates artists", () => {
    const rows = ["a1","a2","a3","a4","b1","c1"].map((id) => ({ id, artist_user_id: id[0] }));
    expect(mixArtists(rows).map((r) => r.id)).toEqual(["a1","b1","c1","a2"]);
  });
});
