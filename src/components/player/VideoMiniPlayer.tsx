import { useEffect, useRef } from "react";
import { useNavigate } from "@tanstack/react-router";
import { useVideoSession } from "@/lib/video-session";
import { Button } from "@/components/ui/button";
import { LoaderCircle, Maximize2, Pause, Play, X } from "lucide-react";

/** Floating host for the shared video element while the viewer browses other pages. */
export function VideoMiniPlayer({ hidden = false }: { hidden?: boolean }) {
  const { current, expanded, playing, loading, error, mount, toggle, close } = useVideoSession();
  const navigate = useNavigate();
  const host = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!host.current) return;
    return mount(host.current, 0);
  }, [mount]);
  // Live and Arena production pages own their audio, so a minimized video ends there.
  useEffect(() => {
    if (hidden && current) close();
  }, [hidden, current, close]);

  const visible = !!current && !expanded && !hidden;
  const expand = () => { if (current) void navigate({ to: "/videos/$id", params: { id: current.id } }); };
  return <aside aria-label="Video mini player" aria-hidden={!visible} className={`video-mini-player fixed z-40 overflow-hidden rounded-lg border border-border bg-card text-foreground ${visible ? "" : "hidden"}`}>
    <div className="relative aspect-video w-full bg-background">
      <div ref={host} className="h-full w-full" />
      <button type="button" aria-label="Expand video" onClick={expand} className="absolute inset-0" />
      {loading && <div role="status" className="pointer-events-none absolute inset-0 grid place-items-center bg-background/80 text-muted-foreground"><LoaderCircle className="animate-spin" /></div>}
      <div className="absolute right-1.5 top-1.5 flex gap-1.5">
        <Button variant="secondary" size="icon" aria-label="Expand video" className="h-8 w-8 opacity-90" onClick={expand}><Maximize2 /></Button>
        <Button variant="secondary" size="icon" aria-label="Close video" className="h-8 w-8 opacity-90" onClick={close}><X /></Button>
      </div>
    </div>
    <div className="flex items-center gap-2 px-2 py-1.5">
      <Button variant="ghost" size="icon" aria-label={playing ? "Pause video" : "Play video"} className="h-9 w-9 shrink-0" onClick={toggle}>{playing ? <Pause /> : <Play />}</Button>
      <p className="min-w-0 flex-1 truncate text-sm font-semibold">{error || current?.title}</p>
    </div>
  </aside>;
}
