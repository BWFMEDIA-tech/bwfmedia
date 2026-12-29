import { Heart, ListMusic, Mic2, Pause, Play, Repeat, Repeat1, Shuffle, SkipBack, SkipForward, Volume2 } from "lucide-react";
import { useEffect, useState } from "react";
import { usePlayer } from "@/lib/player-context";
import { usePreferences } from "@/lib/app-preferences";
import { useAuth } from "@/lib/auth-context";
import { toast } from "sonner";
import { getMyTrackLikes, toggleTrackLike } from "@/lib/track-likes.functions";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { SignedImg } from "@/components/ui/signed-img";
import { Button } from "@/components/ui/button";
import { MusicDetails, formatPlayerTime } from "./MusicDetails";
import { useVideoSession } from "@/lib/video-session";
import { DockSlide } from "./DockSlide";

export function GlobalPlayer({ hidden = false }: { hidden?: boolean }) {
  const p = usePlayer();
  const showBars = usePreferences().visualizer;
  const auth = useAuth();
  const [expanded, setExpanded] = useState(false);
  const [saving, setSaving] = useState(false);
  const qc = useQueryClient();
  const videoSession = useVideoSession();
  // A minimized video takes over the bottom bar until it is closed or a song starts.
  const videoDocked = !!videoSession.current && !videoSession.expanded;
  const track = p.track?.mediaType === "video" ? null : p.track;
  const detailTrack = p.detailTrack?.mediaType === "video" ? null : p.detailTrack;
  const likes = useQuery({ queryKey: ["my-track-likes", track ? [track.id] : []], queryFn: () => getMyTrackLikes({ data: { trackIds: track ? [track.id] : [] } }), enabled: !!auth.user && !!track && track.mediaType !== "video" });
  const liked = !!track && (likes.data?.liked.includes(track.id) ?? false);
  useEffect(() => {
    document.documentElement.toggleAttribute("data-music-player", (!!track || videoDocked) && !hidden);
    return () => document.documentElement.removeAttribute("data-music-player");
  }, [!!track, videoDocked, hidden]);
  // Tapping the album in the iPhone Dynamic Island / lock-screen player foregrounds
  // the installed app — open Now Playing so the song is front and center.
  useEffect(() => {
    if (hidden) return;
    const standalone =
      window.matchMedia?.("(display-mode: standalone)").matches ||
      (navigator as { standalone?: boolean }).standalone === true;
    if (!standalone) return;
    const onVisible = () => {
      if (document.visibilityState === "visible" && p.track && p.isPlaying && !p.detailTrack) setExpanded(true);
    };
    document.addEventListener("visibilitychange", onVisible);
    return () => document.removeEventListener("visibilitychange", onVisible);
  }, [hidden, p.track, p.isPlaying, p.detailTrack]);
  const toggleLike = async () => {
    if (!track || saving) return;
    if (!auth.user) { toast.error("Sign in to save music"); return; }
    setSaving(true);
    try { await toggleTrackLike({ data: { trackId: track.id } }); await qc.invalidateQueries({ queryKey: ["my-track-likes"] }); qc.invalidateQueries({ queryKey: ["artist-meta"] }); }
    catch { toast.error("Couldn't save this track"); }
    finally { setSaving(false); }
  };
  if (hidden) return null;
  return <>
    {(detailTrack || (expanded && track)) && <MusicDetails nowPlaying={!detailTrack} onClose={() => { p.closeDetails(); setExpanded(false); }} />}
    {track && !videoDocked && <section aria-label="Music player" className="music-mini-player music-playback-surface fixed inset-x-0 z-40 border-t border-border text-foreground">
      <DockSlide>
      <div className="music-mini-layout grid grid-cols-[minmax(0,1fr)_auto] items-center gap-2 px-3 py-3 md:grid-cols-[minmax(0,1fr)_minmax(320px,2fr)_minmax(0,1fr)] md:px-5">
        <div className="flex min-w-0 items-center gap-2">
          <Button variant="ghost" aria-label={`Open Now Playing: ${track.title}`} onClick={() => { p.closeDetails(); setExpanded(true); }} className="h-auto min-w-0 flex-1 justify-start gap-3 px-0 text-left hover:bg-transparent">
            <span className="h-12 w-12 shrink-0 overflow-hidden rounded bg-secondary">{track.coverUrl ? <SignedImg displayWidth={64} loading="eager" src={track.coverUrl} alt="" data-crop="cover" className="tv-square-artwork h-full w-full object-cover object-center" /> : <span className="grid h-full place-items-center"><Mic2 className="text-muted-foreground" /></span>}</span>
            <span className="min-w-0"><span className="flex min-w-0 items-center gap-2 text-sm font-semibold">{showBars && <span className="tunevio-visualizer shrink-0" data-playing={p.isPlaying} aria-hidden><span /><span /><span /><span /></span>}<span className="truncate">{track.title}</span></span><span className="mt-1 block truncate text-xs font-normal text-muted-foreground">{track.artist}</span></span>
          </Button>
          {track.mediaType !== "video" && <Button variant="ghost" size="icon" aria-label={liked ? "Unsave track" : "Save track"} aria-pressed={liked} disabled={saving} onClick={() => void toggleLike()} className={`shrink-0 ${liked ? "text-primary" : "text-muted-foreground"}`}><Heart fill={liked ? "currentColor" : "none"} /></Button>}
        </div>
        <div className="flex min-w-0 flex-col items-center gap-1">
          <div className="music-universal-controls flex items-center gap-1">
            <Button variant="ghost" size="icon" aria-label="Shuffle" aria-pressed={p.shuffle} onClick={p.toggleShuffle} className={`h-8 w-8 ${p.shuffle ? "text-primary" : "text-muted-foreground"}`}><Shuffle /></Button>
            <Button variant="ghost" size="icon" aria-label="Previous" onClick={p.prev} className="h-8 w-8"><SkipBack /></Button>
            <Button variant="ghost" size="icon" aria-label={p.isPlaying ? "Pause" : "Play"} onClick={p.toggle} className="h-11 w-11 [&_svg]:size-8">{p.isPlaying ? <Pause fill="currentColor" /> : <Play fill="currentColor" />}</Button>
            <Button variant="ghost" size="icon" aria-label="Next" onClick={p.next} className="h-8 w-8"><SkipForward /></Button>
            <Button variant="ghost" size="icon" aria-label={`Repeat ${p.repeat}`} onClick={p.cycleRepeat} className={`h-8 w-8 ${p.repeat !== "off" ? "text-primary" : "text-muted-foreground"}`}>{p.repeat === "one" ? <Repeat1 /> : <Repeat />}</Button>
          </div>
          <div className="music-universal-seek flex w-full items-center gap-2">
            <span className="text-[11px] tabular-nums text-muted-foreground">{formatPlayerTime(p.progress)}</span>
            <input aria-label="Mini player seek" type="range" min={0} max={p.duration || 1} step={0.1} value={Math.min(p.progress, p.duration || 1)} disabled={!p.duration} onChange={(e) => p.seek(Number(e.target.value))} style={{ background: `linear-gradient(to right, var(--foreground) ${p.duration ? (Math.min(p.progress, p.duration) / p.duration) * 100 : 0}%, var(--music-progress-track) 0)` }} className="music-mini-progress min-w-0 flex-1 rounded-full" />
            <span className="text-[11px] tabular-nums text-muted-foreground">-{formatPlayerTime(Math.max(p.duration - p.progress, 0))}</span>
          </div>
        </div>
        <div className="hidden min-w-0 items-center justify-end gap-3 md:flex"><Volume2 className="h-4 w-4 shrink-0 text-muted-foreground" /><input type="range" aria-label="Music volume" min={0} max={1} step={0.01} value={p.volume} onChange={(e) => p.setVolume(Number(e.target.value))} className="w-20 accent-primary" /><Button variant="ghost" size="icon" aria-label="Queue" onClick={() => { p.closeDetails(); setExpanded(true); }}><ListMusic /></Button></div>
      </div>
      </DockSlide>
    </section>}
  </>;
}
