import { useEffect, useRef, useState } from "react";
import { signVideoPath } from "@/lib/video-urls";
import { usePlayer } from "@/lib/player-context";
import { Button } from "@/components/ui/button";
import { LoaderCircle } from "lucide-react";

/** Dedicated uploaded-video playback, independent of the saved music queue. */
export function MusicVideoPlayer({ storagePath, thumbnailPath, title }: { storagePath: string; thumbnailPath: string | null; title: string }) {
  const player = usePlayer();
  const video = useRef<HTMLVideoElement>(null);
  const [source, setSource] = useState<string | null>(null);
  const [poster, setPoster] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let active = true;
    setSource(null);
    setPoster(null);
    setError("");
    setLoading(true);
    void Promise.all([signVideoPath(storagePath), signVideoPath(thumbnailPath)]).then(([url, image]) => {
      if (!active) return;
      setSource(url);
      setPoster(image);
      setLoading(false);
      if (!url) setError("This video could not load. Please try again.");
    }).catch(() => {
      if (!active) return;
      setLoading(false);
      setError("This video could not load. Please try again.");
    });
    return () => { active = false; };
  }, [storagePath, thumbnailPath, attempt]);

  useEffect(() => {
    if (player.isPlaying) video.current?.pause();
  }, [player.isPlaying]);

  return <section aria-label="Video playback">
    <div className="relative aspect-video w-full overflow-hidden rounded-lg bg-background">
      <video
        key={`${storagePath}:${attempt}`}
        ref={video}
        src={source ?? undefined}
        poster={poster ?? undefined}
        controls
        playsInline
        preload="metadata"
        aria-label={title}
        className="h-full w-full object-contain"
        onPlay={player.pause}
        onError={() => { if (source) setError("Video unavailable. Please try again."); }}
        onLoadedData={() => setError("")}
      />
      {loading && <div role="status" className="pointer-events-none absolute inset-0 flex items-center justify-center gap-2 bg-background/80 text-muted-foreground"><LoaderCircle className="animate-spin" /> Loading video…</div>}
    </div>
    {error && <div role="alert" className="mt-3 flex flex-wrap items-center gap-3 text-sm text-destructive">{error}<Button variant="secondary" size="sm" onClick={() => setAttempt(value => value + 1)}>Try again</Button></div>}
  </section>;
}