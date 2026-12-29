import type { PlayerTrack } from "@/lib/player-context";

type ArtistSong = { id: string; title: string; audio_url: string | null; cover_url: string | null; duration_seconds: number | null };

/** Use the resolved artist's public catalog, never a mixed discovery queue. */
export function artistSongList(selected: PlayerTrack, source: PlayerTrack[], artistId: string | null | undefined, songs: ArtistSong[] = []): PlayerTrack[] {
  const result: PlayerTrack[] = [];
  const ids = new Set<string>();
  const audio = new Set<string>();
  const add = (item: PlayerTrack) => {
    if (item.mediaType === "video" || !item.audioUrl || ids.has(item.id) || audio.has(item.audioUrl)) return;
    ids.add(item.id);
    audio.add(item.audioUrl);
    result.push(item);
  };
  // Keep catalog positions independent of the currently playing song.
  if (!songs.some(song => song.id === selected.id || (!!song.audio_url && song.audio_url === selected.audioUrl))) add(selected);
  for (const song of songs) {
    const matchesSelected = selected.id === song.id || (!!song.audio_url && selected.audioUrl === song.audio_url);
    const existing = matchesSelected ? selected : source.find(item => item.mediaType !== "video" && (item.id === song.id || (!!song.audio_url && item.audioUrl === song.audio_url)));
    add(existing ?? { id: song.id, title: song.title, artist: selected.artist, artistId: artistId ?? null, audioUrl: song.audio_url ?? "", coverUrl: song.cover_url, durationSec: song.duration_seconds });
  }
  return result;
}