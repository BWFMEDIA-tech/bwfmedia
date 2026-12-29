import { describe, expect, it } from "vitest";
import type { PlayerTrack } from "@/lib/player-context";
import { artistSongList } from "./artist-song-list";

const selected: PlayerTrack = { id: "a", title: "First", artist: "Artist A", artistId: "artist-a", audioUrl: "first.mp3" };
const other: PlayerTrack = { id: "b", title: "Other", artist: "Artist B", artistId: "artist-b", audioUrl: "other.mp3" };
const song = { id: "c", title: "Second", audio_url: "second.mp3", cover_url: null, duration_seconds: 120 };

describe("artist-only song page", () => {
  it("keeps clicked tracks in their original numbered catalog positions", () => {
    const second: PlayerTrack = { id: "c", title: "Second", artist: "Artist A", artistId: "artist-a", audioUrl: "second.mp3" };
    const third: PlayerTrack = { id: "d", title: "Third", artist: "Artist A", artistId: "artist-a", audioUrl: "third.mp3" };
    const source = [selected, second, third];
    const catalog = [
      { ...song, id: selected.id, audio_url: selected.audioUrl },
      song,
      { ...song, id: third.id, audio_url: third.audioUrl },
    ];
    for (const clicked of [second, third, selected]) {
      expect(artistSongList(clicked, source, "artist-a", catalog).map(track => track.id)).toEqual(["a", "c", "d"]);
    }
  });
  it("preserves clicked song restrictions without moving it above earlier songs", () => {
    const second: PlayerTrack = { id: "c", title: "Second", artist: "Artist A", artistId: "artist-a", audioUrl: "second.mp3", preview: true };
    const result = artistSongList(second, [selected, second], "artist-a", [{ ...song, id: "a", audio_url: "first.mp3" }, song]);
    expect(result[1]).toEqual(second);
    expect(result.map(track => track.id)).toEqual(["a", "c"]);
  });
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