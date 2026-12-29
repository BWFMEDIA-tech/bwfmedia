import { useQuery } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import { Clock3, Heart, MoreHorizontal, Play, Share2 } from "lucide-react";
import { useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { getArtistMeta } from "@/lib/artist-meta.functions";
import { type PlayerTrack, usePlayer } from "@/lib/player-context";
import { Button } from "@/components/ui/button";
import { MediaCard } from "@/components/tunevio/cards";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { useSignedVideoUrl } from "@/lib/video-urls";

function ArtistMusicVideoThumbnail({ path }: { path: string | null }) {
  const url = useSignedVideoUrl(path);
  return url ? <img src={url} alt="" loading="lazy" className="aspect-video w-full rounded object-cover" /> : <div className="grid aspect-video w-full place-items-center rounded bg-secondary"><Play className="h-8 w-8 text-muted-foreground" /></div>;
}

export function useMusicDetailCatalog(track: PlayerTrack | null | undefined, ids: string[]) {
  const songs = useQuery({
    queryKey: ["music-detail-song-info", ids],
    enabled: ids.length > 0,
    staleTime: 60_000,
    queryFn: async () => {
      const rows: Array<{ id: string; artist_user_id: string | null; play_count: number; duration_seconds: number | null }> = [];
      for (let i = 0; i < ids.length; i += 100) {
        const { data, error } = await supabase.from("play_tracks").select("id, artist_user_id, play_count, duration_seconds").in("id", ids.slice(i, i + 100));
        if (error) throw error;
        rows.push(...(data ?? []));
      }
      return rows;
    },
  });
  const artistId = track?.artistId || songs.data?.find(row => row.id === track?.id)?.artist_user_id;
  const artist = useQuery({ queryKey: ["artist-meta", artistId], queryFn: () => getArtistMeta({ data: { id: artistId ?? "" } }), enabled: !!artistId, staleTime: 60_000 });
  return { songs, artist, artistId };
}

function time(seconds: number | null | undefined) {
  return seconds != null && seconds > 0 ? `${Math.floor(seconds / 60)}:${String(Math.floor(seconds % 60)).padStart(2, "0")}` : "--:--";
}

export function MusicDetailSongs({ queue, selectedId, catalog, onStart, onLike, onShare, likedIds, saving, onClose }: {
  queue: PlayerTrack[]; selectedId: string; catalog: ReturnType<typeof useMusicDetailCatalog>;
  onStart: (track: PlayerTrack) => void; onLike: (track: PlayerTrack) => void; onShare: (track: PlayerTrack) => void;
  likedIds: string[]; saving: boolean; onClose: () => void;
}) {
  const player = usePlayer();
  const [visible, setVisible] = useState(5);
  const meta = catalog.artist.data;
  const selected = queue.find(item => item.id === selectedId);
  const more: PlayerTrack[] = (meta?.tracks ?? []).filter(row => row.id !== selectedId && !!row.audio_url && row.audio_url !== selected?.audioUrl).map(row => ({ id: row.id, title: row.title, artist: meta?.name || queue[0]?.artist || "", artistId: meta?.artistId ?? null, audioUrl: row.audio_url ?? "", coverUrl: row.cover_url, durationSec: row.duration_seconds }));
  return <>
    <section className="music-song-section" aria-label="Artist songs">
      <div className="overflow-x-auto overscroll-contain" tabIndex={0} aria-label="Artist song list">
        <table className="music-song-table w-full text-left">
          <thead><tr><th scope="col">#</th><th scope="col">Title</th><th scope="col" className="text-right">Plays</th><th scope="col" className="text-right"><Clock3 className="ml-auto h-4 w-4" aria-label="Duration" /></th><th scope="col"><span className="sr-only">More actions</span></th></tr></thead>
          <tbody>{queue.slice(0, visible).map((item, index) => {
            const info = catalog.songs.data?.find(row => row.id === item.id) ?? meta?.tracks.find(row => row.id === item.id || (!!item.audioUrl && row.audio_url === item.audioUrl));
            const active = player.track?.id === item.id;
            return <tr key={`${item.id}:${index}`} aria-current={active ? "true" : undefined}>
              <td>{active && player.isPlaying ? <span className="tunevio-visualizer text-brand-cyan" data-playing="true" aria-label="Playing"><span /><span /><span /><span /></span> : index + 1}</td>
              <td><Button variant="ghost" className={`h-auto w-full min-w-0 justify-start whitespace-normal px-0 py-2 text-left hover:bg-transparent ${active ? "text-brand-cyan" : "text-foreground"}`} aria-label={`Play ${item.title}`} disabled={!item.audioUrl && !item.videoUrl} onClick={() => onStart(item)}><span className="min-w-0"><span className="block break-words font-semibold">{item.title}</span><span className="mt-1 block text-sm font-normal text-muted-foreground">{item.artist}</span></span></Button></td>
              <td className="text-right tabular-nums">{info ? info.play_count.toLocaleString() : "—"}</td>
              <td className="text-right tabular-nums">{time(item.durationSec ?? info?.duration_seconds)}</td>
              <td><DropdownMenu><DropdownMenuTrigger asChild><Button size="icon" variant="ghost" aria-label={`Options for ${item.title}`}><MoreHorizontal /></Button></DropdownMenuTrigger><DropdownMenuContent align="end"><DropdownMenuItem disabled={!item.audioUrl && !item.videoUrl} onSelect={() => onStart(item)}><Play /> Play / pause</DropdownMenuItem>{item.mediaType !== "video" && <DropdownMenuItem disabled={saving} onSelect={() => onLike(item)}><Heart />{likedIds.includes(item.id) ? "Remove from saved" : "Save track"}</DropdownMenuItem>}<DropdownMenuItem onSelect={() => onShare(item)}><Share2 /> Share</DropdownMenuItem></DropdownMenuContent></DropdownMenu></td>
            </tr>;
          })}</tbody>
        </table>
      </div>
      {queue.length > visible && <div className="mt-4 text-center"><Button variant="outline" size="sm" className="rounded-full" onClick={() => setVisible(value => value + 10)}>Show more</Button></div>}
    </section>
    <section className="music-more-section" aria-label="Artist music videos">
      <h2 className="mb-4 text-lg font-semibold">Artist music videos</h2>
      {catalog.artist.isLoading || !catalog.artistId ? <p role="status" className="text-sm text-muted-foreground">Loading artist videos…</p> : catalog.artist.isError ? <div role="alert"><p className="text-sm text-muted-foreground">Artist videos could not load.</p><Button variant="outline" size="sm" className="mt-3" onClick={() => void catalog.artist.refetch()}>Try again</Button></div> : meta?.videos.length ? <div className="grid grid-cols-2 gap-4 lg:grid-cols-3 xl:grid-cols-4">
        {meta.videos.map(video => <Link key={video.id} to="/videos/$id" params={{ id: video.id }} onClick={onClose} aria-label={`Watch ${video.title}`} className="group min-w-0 space-y-2 text-brand-silver hover:text-brand-cyan">
          <div className="relative"><ArtistMusicVideoThumbnail path={video.thumbnail_path} /><span className="absolute bottom-2 right-2 grid h-9 w-9 place-items-center rounded-full bg-primary text-primary-foreground"><Play className="h-4 w-4" fill="currentColor" /></span></div>
          <p className="break-words text-sm font-semibold">{video.title}</p>
        </Link>)}
      </div> : <p className="text-sm text-muted-foreground">No published music videos available.</p>}
    </section>
    {more.length > 0 && <section className="music-more-section" aria-label="More by artist">
      <div className="mb-4 flex items-center justify-between gap-4"><h2 className="min-w-0 break-words text-lg font-semibold">More by {meta?.name || queue[0]?.artist}</h2>{catalog.artistId && <Link to="/artist/$id" params={{ id: catalog.artistId }} onClick={onClose} className="shrink-0 text-sm font-semibold text-brand-silver hover:text-brand-cyan">See all</Link>}</div>
      <div className="music-more-rail">{more.map(item => <MediaCard key={item.id} title={item.title} subtitle={item.artist} imageUrl={item.coverUrl ?? undefined} playing={player.track?.id === item.id && player.isPlaying} onPlay={() => { if (player.track?.id === item.id) player.toggle(); else player.play(item, more); }} onOpen={() => { player.openDetails(item, more); if (player.track?.id !== item.id || !player.isPlaying) player.play(item, more); }} />)}</div>
    </section>}
  </>;
}