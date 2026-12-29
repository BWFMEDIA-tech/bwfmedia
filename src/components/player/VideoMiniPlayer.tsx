import { useEffect, useRef, useState } from "react";
import { useNavigate } from "@tanstack/react-router";
import { useVideoSession } from "@/lib/video-session";
import { usePlayer } from "@/lib/player-context";
import { Button } from "@/components/ui/button";
import { LoaderCircle, Maximize2, Pause, Play, X } from "lucide-react";
import { formatPlayerTime } from "./MusicDetails";
import { DockSlide } from "./DockSlide";

/** Docked bottom-bar host for the shared video element while the viewer browses other pages. */
export function VideoMiniPlayer({ hidden = false }: { hidden?: boolean }) {
  const { current, expanded, playing, loading, error, mount, toggle, close, video } = useVideoSession();
  const musicPlaying = usePlayer().isPlaying;
  const navigate = useNavigate();
  const host = useRef<HTMLDivElement>(null);
  const [time, setTime] = useState({ progress: 0, duration: 0 });

  useEffect(() => {
    if (!host.current) return;
    return mount(host.current, 0);
  }, [mount]);
  // Live and Arena production pages own their audio, so a minimized video ends there.
  useEffect(() => {
    if (hidden && current) close();
  }, [hidden, current, close]);
  // Starting a song replaces a minimized video, so the bar goes back to the music.
  useEffect(() => {
    if (musicPlaying && current && !expanded) close();
  }, [musicPlaying, current, expanded, close]);

  const visible = !!current && !expanded && !hidden;
  useEffect(() => {
    if (!visible) return;
    const el = video();
    const sync = () => setTime({ progress: el.currentTime || 0, duration: Number.isFinite(el.duration) ? el.duration : 0 });
    sync();
    const events = ["timeupdate", "durationchange", "seeked", "emptied"] as const;
    events.forEach((name) => el.addEventListener(name, sync));
    return () => events.forEach((name) => el.removeEventListener(name, sync));
  }, [visible, video]);

  const expand = () => { if (current) void navigate({ to: "/videos/$id", params: { id: current.id } }); };
  const seek = (value: number) => { video().currentTime = value; setTime((t) => ({ ...t, progress: value })); };
  const { progress, duration } = time;
  const percent = duration ? (Math.min(progress, duration) / duration) * 100 : 0;
  return <section aria-label="Video mini player" aria-hidden={!visible} className={`music-mini-player fixed inset-x-0 z-40 border-t border-border bg-card/95 text-foreground backdrop-blur-xl ${visible ? "" : "hidden"}`}>
    <DockSlide>
    <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-2 px-3 py-3 md:grid-cols-[minmax(0,1fr)_minmax(320px,2fr)_minmax(0,1fr)] md:px-5">
      <div className="flex min-w-0 items-center gap-3">
        <div className="relative aspect-video h-12 shrink-0 overflow-hidden rounded bg-background">
          <div ref={host} className="h-full w-full" />
          {loading && <div role="status" className="pointer-events-none absolute inset-0 grid place-items-center bg-background/80 text-muted-foreground"><LoaderCircle className="h-4 w-4 animate-spin" /></div>}
          <button type="button" aria-label="Expand video" onClick={expand} className="absolute inset-0" />
        </div>
        <button type="button" onClick={expand} className="min-w-0 flex-1 text-left">
          <span className="block truncate text-sm font-semibold">{error || current?.title}</span>
          <span className="mt-1 block truncate text-xs text-muted-foreground">Video</span>
        </button>
      </div>
      <div className="flex w-36 min-w-0 flex-col items-center gap-1 md:w-auto">
        <div className="flex items-center gap-1">
          <Button variant="secondary" size="icon" aria-label={playing ? "Pause video" : "Play video"} onClick={toggle} className="h-10 w-10 rounded-full [&_svg]:size-5">{playing ? <Pause /> : <Play />}</Button>
          <Button variant="ghost" size="icon" aria-label="Close video" onClick={close} className="h-9 w-9 text-muted-foreground md:hidden"><X /></Button>
        </div>
        <div className="flex w-full items-center gap-2">
          <span className="text-[11px] tabular-nums text-muted-foreground">{formatPlayerTime(progress)}</span>
          <input aria-label="Video seek" type="range" min={0} max={duration || 1} step={0.1} value={Math.min(progress, duration || 1)} disabled={!duration} onChange={(e) => seek(Number(e.target.value))} style={{ background: `linear-gradient(to right, var(--primary) ${percent}%, color-mix(in oklab, var(--muted-foreground) 30%, transparent) 0)` }} className="music-mini-progress min-w-0 flex-1 rounded-full" />
          <span className="hidden text-[11px] tabular-nums text-muted-foreground md:inline">{formatPlayerTime(duration)}</span>
        </div>
      </div>
      <div className="hidden min-w-0 items-center justify-end gap-1 md:flex">
        <Button variant="ghost" size="icon" aria-label="Expand video" onClick={expand}><Maximize2 /></Button>
        <Button variant="ghost" size="icon" aria-label="Close video" onClick={close}><X /></Button>
      </div>
    </div>
    </DockSlide>
  </section>;
}
