import { useState } from "react";
import { Play, RotateCcw } from "lucide-react";
import { Button } from "@/components/ui/button";

/** Mount the media source only after a visitor chooses to play it. */
export function LandingIntro({ videoUrl, coverUrl }: { videoUrl: string; coverUrl: string }) {
  const [started, setStarted] = useState(false);
  const [failed, setFailed] = useState(false);

  return (
    <section className="relative px-5 pb-16 sm:px-10" aria-labelledby="intro-heading">
      <div className="mx-auto max-w-6xl border-t border-border pt-10 text-center">
        <h2 id="intro-heading" className="text-3xl font-semibold sm:text-4xl">Meet Tunevio</h2>
        <div className="relative mx-auto mt-8 aspect-[9/16] w-full max-w-[min(24rem,39.375svh)] overflow-hidden rounded-lg border border-primary/30 bg-background">
          {started ? (
            <video
              src={videoUrl}
              poster={coverUrl}
              controls
              autoPlay
              playsInline
              preload="none"
              aria-label="Meet Tunevio introduction video"
              className="h-full w-full object-contain"
              onError={() => { setFailed(true); setStarted(false); }}
            />
          ) : (
            <>
              <img
                src={coverUrl}
                alt="Tunevio introduction, the sound of independence"
                width={720}
                height={1280}
                loading="lazy"
                decoding="async"
                className="h-full w-full object-contain"
              />
              <Button
                variant="outline"
                className="absolute left-1/2 top-1/2 h-16 w-16 -translate-x-1/2 -translate-y-1/2 rounded-full border-primary bg-background/90 text-primary hover:bg-background [&_svg]:size-7"
                aria-label={failed ? "Retry Tunevio introduction video" : "Play Tunevio introduction video"}
                onClick={() => { setFailed(false); setStarted(true); }}
              >
                {failed ? <RotateCcw aria-hidden="true" /> : <Play aria-hidden="true" />}
              </Button>
            </>
          )}
        </div>
        {failed && <p role="alert" className="mt-3 text-sm text-muted-foreground">The video couldn’t load. Please try again.</p>}
      </div>
    </section>
  );
}