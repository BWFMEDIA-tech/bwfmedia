import { useEffect, useRef } from "react";
import { useNavigate } from "@tanstack/react-router";
import { useVideoSession } from "@/lib/video-session";
import { Button } from "@/components/ui/button";
import { LoaderCircle, Minimize2 } from "lucide-react";

/** Full-size host for the shared uploaded-video element, independent of the saved music queue. */
export function MusicVideoPlayer({ id, storagePath, thumbnailPath, title }: { id: string; storagePath: string; thumbnailPath: string | null; title: string }) {
  const { open, mount, minimize, retry, loading, error, current } = useVideoSession();
  const navigate = useNavigate();
  const host = useRef<HTMLDivElement>(null);

  useEffect(() => {
    open({ id, title, storagePath, thumbnailPath });
  }, [open, id, title, storagePath, thumbnailPath]);
  useEffect(() => {
    if (!host.current) return;
    return mount(host.current, 1);
  }, [mount]);

  const active = current?.id === id;
  return <section aria-label="Video playback">
    <div className="relative aspect-video w-full overflow-hidden rounded-lg bg-background">
      <div ref={host} className="h-full w-full" />
      {active && loading && <div role="status" className="pointer-events-none absolute inset-0 flex items-center justify-center gap-2 bg-background/80 text-muted-foreground"><LoaderCircle className="animate-spin" /> Loading video…</div>}
      <Button
        variant="secondary"
        size="icon"
        aria-label="Minimize video"
        className="absolute right-3 top-3 z-10 opacity-90"
        onClick={() => { minimize(); void navigate({ to: "/videos" }); }}
      >
        <Minimize2 />
      </Button>
    </div>
    {active && error && <div role="alert" className="mt-3 flex flex-wrap items-center gap-3 text-sm text-destructive">{error}<Button variant="secondary" size="sm" onClick={retry}>Try again</Button></div>}
  </section>;
}
