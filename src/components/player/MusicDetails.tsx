import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties } from "react";
import { Link } from "@tanstack/react-router";
import { CheckCircle2, ChevronDown, Heart, Info, ListMusic, Mic2, MoreHorizontal, Pause, Play, PlusCircle, Repeat, Repeat1, Share, Share2, Shuffle, SkipBack, SkipForward } from "lucide-react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { usePlayer, type PlayerTrack } from "@/lib/player-context";
import { MediaCanvas } from "./MediaCanvas";
import { VideoPlayerEngagement } from "./VideoPlayerEngagement";
import { useAuth } from "@/lib/auth-context";
import { getMyTrackLikes, toggleTrackLike } from "@/lib/track-likes.functions";
import { SignedImg } from "@/components/ui/signed-img";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { MusicOptionsSheet } from "@/components/player/MusicOptionsSheet";
import { ContentSafetyMenu } from "@/components/safety/ContentSafetyMenu";
import { cacheArtworkPalette, extractArtworkPalette, getCachedArtworkPalette, type ArtworkPalette } from "@/lib/artwork-palette";
import { preloadSignedImage } from "@/lib/useSignedAvatar";

export function formatPlayerTime(seconds: number) {
  if (!Number.isFinite(seconds) || seconds <= 0) return "0:00";
  return `${Math.floor(seconds / 60)}:${String(Math.floor(seconds % 60)).padStart(2, "0")}`;
}

export async function shareMusic(track: PlayerTrack) {
  const url = track.mediaType === "video" ? `${window.location.origin}/videos/${encodeURIComponent(track.id)}` : track.artistId ? `${window.location.origin}/artist/${encodeURIComponent(track.artistId)}` : `${window.location.origin}/`;
  try {
    if (navigator.share) await navigator.share({ title: track.title, text: `${track.title} — ${track.artist}`, url });
    else { await navigator.clipboard.writeText(url); toast.success("Music link copied"); }
  } catch (error) {
    if (!(error instanceof DOMException && error.name === "AbortError")) toast.error("Couldn't share this music");
  }
}

/** The single full-screen player used by songs, albums, playlists and every catalog entry point. */
export function MusicDetails({ nowPlaying, onClose, inlineTrack }: { nowPlaying: boolean; onClose: () => void; inlineTrack?: PlayerTrack }) {
  const p = usePlayer();
  const auth = useAuth();
  const qc = useQueryClient();
  const track = inlineTrack ? (p.track?.id === inlineTrack.id ? p.track : inlineTrack) : nowPlaying ? p.track : p.track && p.detailQueue.some(item => item.id === p.track?.id) ? p.track : p.detailTrack;
  const sourceQueue = inlineTrack ? (p.track?.id === inlineTrack.id ? p.queue : [inlineTrack]) : nowPlaying ? p.queue : p.detailQueue;
  const coverUrl = track?.coverUrl ?? null;
  const trackId = track?.id;
  const [credits, setCredits] = useState(false);
  const [saving, setSaving] = useState(false);
  const [options, setOptions] = useState(false);
  const [failedCover, setFailedCover] = useState<string | null>(null);
  const [palette, setPalette] = useState<ArtworkPalette | null>(null);
  const lastCover = useRef<{ id: string; src: string } | null>(null);
  const lastTrackId = useRef(trackId);
  const [outgoing, setOutgoing] = useState<{ id: string; src: string } | null>(null);
  const [sliding, setSliding] = useState(false);
  const touchStart = useRef<{ x: number; y: number } | null>(null);
  const ids = Array.from(new Set([...(track && track.mediaType !== "video" ? [track.id] : []), ...sourceQueue.filter(item => item.mediaType !== "video").map(item => item.id)]));
  const likes = useQuery({ queryKey: ["my-track-likes", ids], queryFn: () => getMyTrackLikes({ data: { trackIds: ids } }), enabled: !!auth.user && ids.length > 0 && track?.mediaType !== "video" });

  useLayoutEffect(() => {
    if (lastTrackId.current !== trackId) {
      setOutgoing(lastCover.current);
      lastCover.current = null;
      setSliding(true);
      lastTrackId.current = trackId;
    }
    setPalette(coverUrl ? getCachedArtworkPalette(coverUrl) : null);
    setCredits(false);
  }, [trackId, coverUrl]);

  useEffect(() => {
    if (!sliding) return;
    const timer = setTimeout(() => { setOutgoing(null); setSliding(false); }, 400);
    return () => clearTimeout(timer);
  }, [trackId, sliding]);

  useEffect(() => {
    const index = sourceQueue.findIndex((item) => item.id === trackId);
    const neighbors = [sourceQueue[index - 1], sourceQueue[index + 1], sourceQueue[0]];
    for (const item of neighbors) {
      if (!item?.coverUrl || item.id === trackId) continue;
      const cover = item.coverUrl;
      preloadSignedImage(cover, 960, (image) => {
        const sampled = extractArtworkPalette(image);
        if (sampled) cacheArtworkPalette(cover, sampled);
      });
    }
  }, [trackId, sourceQueue]);

  if (!track) return null;

  const queue = sourceQueue.length ? sourceQueue : [track];
  const current = p.track?.id === track.id;
  const playing = current && p.isPlaying;
  const liked = likes.data?.liked.includes(track.id) ?? false;
  const progress = current ? p.progress : 0;
  const duration = current ? p.duration : (track.durationSec ?? 0);
  const backgroundStyle = palette ? ({
    "--music-art-top": palette.top,
    "--music-art-bottom": palette.bottom,
    "--music-art-glow": palette.glow,
  } as CSSProperties) : undefined;

  const sampleArtwork = (image: HTMLImageElement) => {
    lastCover.current = { id: track.id, src: image.currentSrc || image.src };
    if (!coverUrl) return;
    const sampled = extractArtworkPalette(image);
    if (!sampled) return;
    cacheArtworkPalette(coverUrl, sampled);
    setPalette(sampled);
  };

  const like = async (item: PlayerTrack) => {
    if (item.mediaType === "video") return;
    if (!auth.user) { toast.error("Sign in to save music"); return; }
    if (saving) return;
    setSaving(true);
    try {
      await toggleTrackLike({ data: { trackId: item.id } });
      await qc.invalidateQueries({ queryKey: ["my-track-likes"] });
      void qc.invalidateQueries({ queryKey: ["artist-meta"] });
    } catch { toast.error("Couldn't save this track"); }
    finally { setSaving(false); }
  };

  const start = (item: PlayerTrack) => {
    if (p.track?.id === item.id) { p.toggle(); return; }
    p.play(item, queue.filter((queued) => !!queued.audioUrl || !!queued.videoUrl));
    if (!nowPlaying && !inlineTrack) p.openDetails(item, queue);
  };

  const step = (direction: -1 | 1) => {
    if (current) {
      if (direction === -1) p.prev();
      else p.next();
      return;
    }
    const index = queue.findIndex((item) => item.id === track.id);
    const target = direction === -1
      ? (queue[index - 1] ?? queue[0])
      : (queue[index + 1] ?? (p.repeat === "all" ? queue[0] : undefined));
    if (target && (target.audioUrl || target.videoUrl)) {
      p.play(target, queue.filter((queued) => !!queued.audioUrl || !!queued.videoUrl));
      if (!nowPlaying && !inlineTrack) p.openDetails(target, queue);
    }
  };

  const content = <>
        <div className="music-detail-background" aria-hidden />
        <div className="music-detail-content relative mx-auto max-w-2xl px-5 pb-[max(1rem,env(safe-area-inset-bottom))] pt-[max(0.5rem,env(safe-area-inset-top))] sm:px-10 sm:pb-8">
          {!inlineTrack && <header className="music-detail-header grid grid-cols-[44px_minmax(0,1fr)_44px] items-center gap-3">
            <Button variant="ghost" size="icon" className="h-11 w-11 rounded-full" aria-label="Back to music" onClick={onClose}><ChevronDown /></Button>
            <div className="min-w-0 text-center text-xs font-semibold uppercase tracking-[0.18em] text-foreground/80">Tunevio Music</div>
            {track.mediaType !== "video" ? <ContentSafetyMenu target={{ targetType: "track", targetId: track.id }} label={track.title} extraItems={<><DropdownMenuItem onSelect={() => void shareMusic(track)}><Share2 /> Share music</DropdownMenuItem><DropdownMenuItem onSelect={() => setCredits(true)}><Info /> Credits</DropdownMenuItem></>} /> : <Button variant="ghost" size="icon" aria-label="Share video" onClick={() => void shareMusic(track)}><Share2 /></Button>}
          </header>}

          {track.mediaType === "video" ? <MediaCanvas track={track} /> : <div className="music-detail-art relative mx-auto aspect-square overflow-hidden rounded-lg bg-secondary"
            data-direction={p.transitionDirection === -1 ? "prev" : "next"}
            data-sliding={sliding}
            onTouchStart={(event) => { const touch = event.touches[0]; if (touch) touchStart.current = { x: touch.clientX, y: touch.clientY }; }}
            onTouchEnd={(event) => {
              const origin = touchStart.current;
              const touch = event.changedTouches[0];
              touchStart.current = null;
              if (!origin || !touch) return;
              const dx = touch.clientX - origin.x;
              const dy = touch.clientY - origin.y;
              if (Math.abs(dx) >= 50 && Math.abs(dx) > Math.abs(dy) * 1.5) step(dx < 0 ? 1 : -1);
            }}
            onTouchCancel={() => { touchStart.current = null; }}>
            {outgoing && <img key={`out:${outgoing.id}`} src={outgoing.src} alt="" aria-hidden data-crop="cover" className="music-cover-outgoing tv-square-artwork absolute inset-0 h-full w-full object-cover object-center" />}
            <div key={track.id} className="music-cover-incoming absolute inset-0">
            {coverUrl && failedCover !== coverUrl ? (
              <SignedImg
                displayWidth={480}
                loading="eager"
                src={coverUrl}
                alt={`${track.title} artwork`}
                crossOrigin="anonymous"
                onLoad={(event) => sampleArtwork(event.currentTarget)}
                onError={() => setFailedCover(coverUrl)}
                data-crop="cover"
                className="tv-square-artwork h-full w-full object-cover object-center"
              />
            ) : <div className="grid h-full place-items-center"><Mic2 className="h-16 w-16 text-muted-foreground" /></div>}
            </div>
          </div>}

          <div className="music-detail-title-row mt-4 flex items-center justify-between gap-3">
            <div className="min-w-0">
              {inlineTrack ? <h1 className="break-words text-xl font-bold leading-tight sm:text-2xl">{track.title}</h1> : <DialogTitle className="break-words text-xl font-bold leading-tight sm:text-2xl">{track.title}</DialogTitle>}
              <p className="mt-1 truncate text-base font-semibold text-brand-silver">
                {track.artistId ? <Link to="/artist/$id" params={{ id: track.artistId }} onClick={onClose}>{track.artist}</Link> : track.artist}
              </p>
              {track.preview && <p className="mt-1 text-xs text-muted-foreground">30-second preview</p>}
            </div>
            {track.mediaType !== "video" && <Button variant="ghost" size="icon" aria-label={liked ? "Remove from saved" : "Save track"} aria-pressed={liked} disabled={saving} onClick={() => void like(track)} className={`h-12 w-12 shrink-0 rounded-full [&_svg]:size-8 ${liked ? "text-primary" : "text-foreground"}`}>
              {liked ? <CheckCircle2 /> : <PlusCircle />}
            </Button>}
          </div>

          <div className="music-detail-seek mt-3">
            <input
              type="range"
              aria-label="Seek music"
              min={0}
              max={duration || 1}
              step={0.1}
              value={Math.min(progress, duration || 1)}
              disabled={!current || !duration}
              onChange={(event) => { if (current) p.seek(Number(event.target.value)); }}
              style={{ background: `linear-gradient(to right, var(--foreground) ${duration ? Math.min(progress / duration, 1) * 100 : 0}%, var(--music-progress-track) 0)` }}
              className="music-expanded-progress w-full"
            />
            <div className="mt-1.5 flex justify-between text-xs tabular-nums text-brand-silver">
              <span>{formatPlayerTime(progress)}</span>
              <span>-{formatPlayerTime(Math.max(duration - progress, 0))}</span>
            </div>
          </div>

          <div className="music-detail-controls my-2 flex items-center justify-between gap-2">
            <Button variant="ghost" size="icon" aria-label="Shuffle music" aria-pressed={p.shuffle} onClick={p.toggleShuffle} className={`h-12 w-12 [&_svg]:size-7 ${p.shuffle ? "text-primary" : "text-foreground"}`}><Shuffle /></Button>
            <Button variant="ghost" size="icon" aria-label="Previous track" onClick={() => step(-1)} className="h-12 w-12 [&_svg]:size-8"><SkipBack fill="currentColor" /></Button>
            <Button size="icon" aria-label={playing ? "Pause music" : "Play music"} disabled={!track.audioUrl && !track.videoUrl} onClick={() => start(track)} className="music-main-toggle h-16 w-16 rounded-full bg-foreground text-background hover:bg-foreground/90 [&_svg]:size-8">
              {playing ? <Pause fill="currentColor" /> : <Play fill="currentColor" className="ml-1" />}
            </Button>
            <Button variant="ghost" size="icon" aria-label="Next track" onClick={() => step(1)} className="h-12 w-12 [&_svg]:size-8"><SkipForward fill="currentColor" /></Button>
            <Button variant="ghost" size="icon" aria-label={`Repeat ${p.repeat}`} onClick={p.cycleRepeat} className={`h-12 w-12 [&_svg]:size-7 ${p.repeat !== "off" ? "text-primary" : "text-foreground"}`}>{p.repeat === "one" ? <Repeat1 /> : <Repeat />}</Button>
          </div>

          <div className="music-detail-secondary flex items-center justify-between">
            <Button variant="ghost" size="icon" aria-label="Track credits" aria-expanded={credits} onClick={() => setCredits((value) => !value)} className={`h-11 w-11 [&_svg]:size-6 ${credits ? "text-primary" : ""}`}><Info /></Button>
            <div className="flex items-center gap-4">
              <Button variant="ghost" size="icon" aria-label="Share music" onClick={() => void shareMusic(track)} className="h-11 w-11 [&_svg]:size-6"><Share /></Button>
              <VolumeControl />
              {track.mediaType !== "video" && <Button variant="ghost" size="icon" aria-label="More options" onClick={() => setOptions(true)} className="h-11 w-11 [&_svg]:size-6"><MoreHorizontal /></Button>}
            </div>
          </div>

          <section className="mt-2" aria-label="Up next queue"><h2 className="mb-2 flex items-center gap-2 text-sm font-semibold"><ListMusic className="h-4 w-4" /> Up next · {queue.length}</h2><ol tabIndex={0} aria-label="Playlist songs" className="max-h-64 overflow-y-auto overscroll-contain divide-y divide-border/40">{queue.map((item, index) => <li key={`${item.id}:${index}`} className="grid grid-cols-[24px_minmax(0,1fr)_40px] items-center gap-3 py-3"><span className="text-sm tabular-nums text-muted-foreground">{p.track?.id === item.id && p.isPlaying ? <span className="text-primary">♫</span> : index + 1}</span><Button variant="ghost" className="h-auto min-w-0 justify-start whitespace-normal px-0 py-2 text-left hover:bg-transparent hover:text-primary" disabled={!item.audioUrl && !item.videoUrl} onClick={() => start(item)}><span className="min-w-0"><span className={`block break-words text-base font-semibold ${track.id === item.id ? "text-primary" : "text-foreground"}`}>{item.title}</span><span className="mt-1 block text-sm font-normal text-muted-foreground">{item.artist}</span></span></Button><DropdownMenu><DropdownMenuTrigger asChild><Button size="icon" variant="ghost" aria-label={`Options for ${item.title}`}><MoreHorizontal /></Button></DropdownMenuTrigger><DropdownMenuContent align="end"><DropdownMenuItem disabled={!item.audioUrl && !item.videoUrl} onSelect={() => start(item)}><Play /> Play / pause</DropdownMenuItem>{item.mediaType !== "video" && <DropdownMenuItem disabled={saving} onSelect={() => void like(item)}><Heart />{likes.data?.liked.includes(item.id) ? "Remove from saved" : "Save track"}</DropdownMenuItem>}<DropdownMenuItem onSelect={() => void shareMusic(item)}><Share2 /> Share</DropdownMenuItem></DropdownMenuContent></DropdownMenu></li>)}</ol></section>
          {!inlineTrack && track.mediaType === "video" && <VideoPlayerEngagement key={track.id} videoId={track.id} />}
          {credits && <section className="my-4 border-y border-border/60 py-4"><h2 className="text-sm font-semibold">Track credits</h2><p className="mt-3 text-xs text-muted-foreground">Artist</p><p className="mt-1 text-sm">{track.artist}</p><p className="mt-3 text-xs text-muted-foreground">Additional credits haven’t been provided for this track.</p></section>}
        </div>
        {track.mediaType !== "video" && <MusicOptionsSheet track={track} open={options} onOpenChange={setOptions} liked={liked} saving={saving} onLike={() => void like(track)} onShare={() => void shareMusic(track)} onCredits={() => setCredits(true)} onNavigate={onClose} />}
    </>;
  if (inlineTrack) return <section className="swara-music-detail" style={backgroundStyle}>{content}</section>;
  return <Dialog open onOpenChange={open => { if (!open) onClose(); }}><DialogContent className="swara-music-detail music-detail-dialog left-0 top-0 block translate-x-0 translate-y-0 overflow-y-auto p-0" style={backgroundStyle} aria-describedby={undefined}>{content}</DialogContent></Dialog>;
}

function VolumeControl() { const p = usePlayer(); return <label className="flex items-center gap-2 text-xs text-muted-foreground">Volume<input type="range" aria-label="Player volume" min={0} max={1} step={0.01} value={p.volume} onChange={e => p.setVolume(Number(e.target.value))} className="w-20 accent-primary" /></label>; }
