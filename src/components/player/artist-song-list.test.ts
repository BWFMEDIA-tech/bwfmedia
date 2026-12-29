import { describe, expect, it } from "vitest";
import type { PlayerTrack } from "@/lib/player-context";
import { artistSongList } from "./artist-song-list";

const selected: PlayerTrack = { id: "a", title: "First", artist: "Artist A", artistId: "artist-a", audioUrl: "first.mp3" };
const other: PlayerTrack = { id: "b", title: "Other", artist: "Artist B", artistId: "artist-b", audioUrl: "other.mp3" };
const song = { id: "c", title: "Second", audio_url: "second.mp3", cover_url: null, duration_seconds: 120 };

describe("artist-only song page", () => {
  it("excludes other artists from a mixed discovery queue", () => {
    expect(artistSongList(selected, [selected, other], "artist-a", [song]).map(track => track.id)).toEqual(["a", "c"]);
  });
  it("shows only the selected song while the public catalog is unavailable", () => {
    expect(artistSongList(selected, [selected, other], undefined).map(track => track.id)).toEqual(["a"]);
  });
  it("keeps original playback restrictions on matching catalog songs", () => {
    const preview = { ...selected, preview: true };
    expect(artistSongList(preview, [preview], "artist-a", [{ ...song, id: "a", audio_url: "first.mp3" }])).toEqual([preview]);
  });
  it("deduplicates selected songs and mirror audio", () => {
    expect(artistSongList(selected, [selected], "artist-a", [{ ...song, id: "mirror", audio_url: "first.mp3" }, song, song]).map(track => track.id)).toEqual(["a", "c"]);
  });
  it("excludes video entries and songs without playable audio", () => {
    expect(artistSongList({ ...selected, mediaType: "video" }, [], "artist-a", [{ ...song, audio_url: null }])).toEqual([]);
  });
});