import { Link } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { Heart, Music2, Play, Share2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { SignedImg } from "@/components/ui/signed-img";
import { usePlayer, type PlayerTrack } from "@/lib/player-context";
import { useAuth } from "@/lib/auth-context";
import { getArtistMeta } from "@/lib/artist-meta.functions";
import { getMyTrackLikes, toggleTrackLike } from "@/lib/track-likes.functions";
import { useSignedVideoUrl } from "@/lib/video-urls";
import { shareMusic } from "@/components/player/MusicDetails";
import { supabase } from "@/integrations/supabase/client";

function VideoThumbnail({ path }: { path: string | null }) {
  const url = useSignedVideoUrl(path);
  return url ? <img src={url} alt="" loading="lazy" className="aspect-video w-full rounded object-cover" /> : <div className="grid aspect-video place-items-center rounded bg-secondary"><Play className="h-5 w-5 text-muted-foreground" /></div>;
}

function TrackRow({ track, queue }: { track: PlayerTrack; queue: PlayerTrack[] }) {
  const player = usePlayer();
  return <Button variant="ghost" onClick={() => player.play(track, queue)} className="h-auto w-full justify-start gap-3 px-1 py-2 text-left" aria-label={`Play ${track.title} by ${track.artist}`}>
    <span className="grid h-11 w-11 shrink-0 place-items-center overflow-hidden rounded bg-secondary">{track.coverUrl ? <SignedImg src={track.coverUrl} alt="" displayWidth={64} className="h-full w-full object-cover" /> : <Music2 className="h-5 w-5 text-muted-foreground" />}</span>
    <span className="min-w-0 flex-1"><span className="block truncate font-medium">{track.title}</span><span className="block truncate text-xs text-muted-foreground">{track.artist}</span></span><Play className="h-4 w-4 shrink-0 text-primary" />
  </Button>;
}

export function NowPlayingPanel() {
  const player = usePlayer();
  const track = player.track;
  const auth = useAuth();
  const qc = useQueryClient();
  const [saving, setSaving] = useState(false);
  const trackArtist = useQuery({
    queryKey: ["panel-track-artist", track?.id],
    enabled: !!track && !track.artistId,
    queryFn: async () => {
      if (!track) return null;
      const { data, error } = await supabase.from("play_tracks").select("artist_user_id").eq("id", track.id).maybeSingle();
      if (error) throw error;
      return data?.artist_user_id ?? null;
    },
    staleTime: 60_000,
  });
  const artistId = track?.artistId || trackArtist.data;
  const artist = useQuery({ queryKey: ["artist-meta", artistId], queryFn: () => getArtistMeta({ data: { id: artistId ?? "" } }), enabled: !!artistId, staleTime: 60_000 });
  const videoOwnerId = artist.data?.artistId || artistId;
  const videos = useQuery({
    queryKey: ["panel-artist-videos", videoOwnerId],
    enabled: !!videoOwnerId,
    queryFn: async () => {
      if (!videoOwnerId) return [];
      const { data, error } = await supabase.from("videos")
        .select("id, title, thumbnail_path")
        .eq("user_id", videoOwnerId).eq("is_published", true).eq("review_status", "approved")
        .order("created_at", { ascending: false }).limit(12);
      if (error) throw error;
      return data ?? [];
    },
    staleTime: 60_000,
  });
  const ids = track ? [track.id] : [];
  const likes = useQuery({ queryKey: ["my-track-likes", ids], queryFn: () => getMyTrackLikes({ data: { trackIds: ids } }), enabled: !!auth.user && !!track });
  const liked = !!track && (likes.data?.liked.includes(track.id) ?? false);
  const save = async () => {
    if (!track || saving) return;
    if (!auth.user) { toast.error("Sign in to save music"); return; }
    setSaving(true);
    try { await toggleTrackLike({ data: { trackId: track.id } }); await qc.invalidateQueries({ queryKey: ["my-track-likes"] }); void qc.invalidateQueries({ queryKey: ["artist-meta"] }); }
    catch { toast.error("Couldn't save this track"); }
    finally { setSaving(false); }
  };
  if (!track || track.mediaType === "video") return <div className="grid min-h-72 place-items-center px-6 text-center"><div><Music2 className="mx-auto mb-4 h-10 w-10 text-primary" /><h2 className="font-semibold">Now Playing</h2><p className="mt-2 text-sm text-muted-foreground">No song selected</p></div></div>;
  const meta = artist.data?.exists ? artist.data : null;
  const artistTracks: PlayerTrack[] = (meta?.tracks ?? []).filter(t => !!t.audio_url).map(t => ({ id: t.id, title: t.title, artist: meta?.name || track.artist, artistId: meta?.artistId ?? artistId ?? null, audioUrl: t.audio_url ?? "", coverUrl: t.cover_url, durationSec: t.duration_seconds }));
  const index = player.queue.findIndex(t => t.id === track.id);
  const upcoming = player.queue.slice(index < 0 ? 0 : index + 1).filter(t => t.id !== track.id && t.mediaType !== "video");
  return <div className="space-y-5 p-4">
    <section className="space-y-3" aria-label="Selected song">
      <div className="grid aspect-square w-full place-items-center overflow-hidden rounded-lg bg-secondary">{track.coverUrl ? <SignedImg key={track.id} src={track.coverUrl} alt={`${track.title} cover`} displayWidth={480} loading="eager" className="h-full w-full object-cover" /> : <Music2 className="h-16 w-16 text-muted-foreground" />}</div>
      <div className="flex items-start gap-2"><div className="min-w-0 flex-1"><h2 className="break-words text-xl font-semibold">{track.title}</h2>{artistId ? <Link to="/artist/$id" params={{ id: artistId }} className="mt-1 block break-words text-sm text-muted-foreground hover:text-primary">{track.artist}</Link> : <p className="text-sm text-muted-foreground">{track.artist}</p>}</div>
        <Button variant="ghost" size="icon" title={liked ? "Unsave track" : "Save track"} aria-label={liked ? "Unsave track" : "Save track"} aria-pressed={liked} disabled={saving || likes.isLoading} onClick={() => void save()} className={liked ? "shrink-0 text-primary" : "shrink-0 text-muted-foreground"}><Heart fill={liked ? "currentColor" : "none"} /></Button>
        <Button variant="ghost" size="icon" title="Share music" aria-label="Share music" onClick={() => void shareMusic(track)} className="shrink-0 text-muted-foreground"><Share2 /></Button>
      </div>
    </section>
    <section className="now-playing-block" aria-labelledby="about-selected-artist"><h3 id="about-selected-artist" className="mb-3 font-semibold">About the artist</h3>
      {artist.isLoading ? <p role="status" className="text-sm text-muted-foreground">Loading artist…</p> : artist.isError ? <div className="space-y-2"><p className="text-sm text-muted-foreground">Artist information couldn’t be loaded.</p><Button variant="outline" size="sm" onClick={() => void artist.refetch()}>Try again</Button></div> : <>
        <div className="flex items-center gap-3">{meta?.photo && <SignedImg src={meta.photo} alt={meta.name || track.artist} displayWidth={96} className="h-14 w-14 shrink-0 rounded-full object-cover" />}<div className="min-w-0"><p className="break-words font-medium">{meta?.name || track.artist}</p>{meta?.monthlyListeners != null && <p className="text-xs text-muted-foreground">{meta.monthlyListeners.toLocaleString()} monthly listeners · last 30 days</p>}</div></div>
        {meta?.bio ? <p className="mt-3 whitespace-pre-line break-words text-sm leading-relaxed text-muted-foreground">{meta.bio}</p> : <p className="mt-3 text-sm text-muted-foreground">No artist bio available.</p>}
        {artistId && <Button variant="outline" size="sm" asChild className="mt-3"><Link to="/artist/$id" params={{ id: artistId }}>View profile</Link></Button>}
      </>}
    </section>
    <section className="now-playing-block" aria-label="Artist music videos"><h3 className="mb-3 font-semibold">Artist music videos</h3>
      {videos.isLoading || trackArtist.isLoading || artist.isLoading ? <p role="status" className="text-sm text-muted-foreground">Loading music videos…</p> : videos.isError ? <div className="space-y-2"><p className="text-sm text-muted-foreground">Music videos couldn’t be loaded.</p><Button variant="outline" size="sm" onClick={() => void videos.refetch()}>Try again</Button></div> : videos.data?.length ? <div className="grid grid-cols-2 gap-3">{videos.data.map(video => <Link key={video.id} to="/videos/$id" params={{ id: video.id }} aria-label={`Watch ${video.title}`} className="group block min-w-0 space-y-2 hover:text-primary"><div className="relative"><VideoThumbnail path={video.thumbnail_path} /><span className="absolute bottom-2 right-2 grid h-9 w-9 place-items-center rounded-full bg-primary text-primary-foreground"><Play className="h-4 w-4" fill="currentColor" /></span></div><p className="break-words text-sm font-medium">{video.title}</p></Link>)}</div> : <p className="text-sm text-muted-foreground">No published music videos available.</p>}
    </section>
    {(meta?.photo || meta?.banner) && <section className="now-playing-block"><h3 className="mb-3 font-semibold">Artist photos</h3>{meta.banner && <SignedImg src={meta.banner} alt={`${track.artist} banner`} displayWidth={480} className="aspect-video w-full rounded object-cover" />}{meta.photo && <SignedImg src={meta.photo} alt={track.artist} displayWidth={160} className="mx-auto mt-3 h-24 w-24 rounded-full object-cover" />}</section>}
    <section className="now-playing-block"><h3 className="mb-3 font-semibold">Credits</h3><p className="break-words text-sm font-medium">{track.artist}</p><p className="mt-1 text-xs text-muted-foreground">Artist</p></section>
    {!!artistTracks.filter(t => t.id !== track.id).length && <section className="now-playing-block"><h3 className="mb-2 font-semibold">More by {meta?.name || track.artist}</h3>{artistTracks.filter(t => t.id !== track.id).slice(0, 6).map(t => <TrackRow key={t.id} track={t} queue={artistTracks} />)}</section>}
    <section className="now-playing-block"><h3 className="mb-2 font-semibold">Next in queue</h3>{upcoming.length ? upcoming.slice(0, 10).map((t, i) => <TrackRow key={`${t.id}-${i}`} track={t} queue={player.queue} />) : <p className="text-sm text-muted-foreground">No upcoming songs</p>}</section>
  </div>;
}