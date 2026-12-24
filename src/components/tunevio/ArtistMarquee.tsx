import { useQuery } from "@tanstack/react-query";
import { useEffect, useRef } from "react";
import { Link } from "@tanstack/react-router";
import { Mic2 } from "lucide-react";
import { getHomeFeed, type FeedArtist } from "@/lib/home-feed.functions";
import { SignedImg } from "@/components/ui/signed-img";

function formatListeners(n: number): string {
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(1).replace(/\.0$/, "")}M`;
  if (n >= 1_000) return `${(n / 1_000).toFixed(1).replace(/\.0$/, "")}K`;
  return String(n);
}

function ArtistTile({ artist, tabbable = true }: { artist: FeedArtist; tabbable?: boolean }) {
  return (
    <Link
      to="/artist/$id"
      params={{ id: artist.id }}
      tabIndex={tabbable ? undefined : -1}
      className="artist-marquee-card group flex w-44 shrink-0 flex-col items-center rounded-2xl border border-border bg-card px-4 py-6 text-center transition-colors hover:border-primary/50 sm:w-52"
    >
      <span className="relative block h-20 w-20 overflow-hidden rounded-full border border-border bg-secondary sm:h-24 sm:w-24">
        {artist.avatarUrl ? (
          <SignedImg
            src={artist.avatarUrl}
            alt={`${artist.name} profile photo`}
            className="h-full w-full object-cover"
          />
        ) : (
          <span className="grid h-full w-full place-items-center">
            <Mic2 className="h-8 w-8 text-muted-foreground" />
          </span>
        )}
      </span>
      <span className="mt-4 block w-full truncate text-base font-bold text-foreground">
        {artist.name}
      </span>
      <span className="mt-1 block w-full truncate text-xs text-muted-foreground">
        {artist.genres[0] ?? "Artist"} · {formatListeners(artist.monthlyListeners)} listeners
      </span>
    </Link>
  );
}

/**
 * One native scroll surface supports touch, trackpads and mouse dragging.
 * Automatic movement yields to interaction and reduced-motion preferences.
 */
export function ArtistMarquee() {
  const feed = useQuery({ queryKey: ["home-feed"], queryFn: () => getHomeFeed(), staleTime: 60_000 });
  const artists = (feed.data?.artists ?? []).filter((a) => a.avatarUrl).slice(0, 12);
  const viewportRef = useRef<HTMLDivElement>(null);
  const firstGroupRef = useRef<HTMLDivElement>(null);
  const interaction = useRef({ hovered: false, focused: false, touching: false, resumeAt: 0 });
  const drag = useRef<{ x: number; left: number; moved: boolean } | null>(null);
  const suppressClick = useRef(false);

  useEffect(() => {
    const viewport = viewportRef.current;
    const group = firstGroupRef.current;
    if (!viewport || !group) return;
    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
    let frame = 0;
    let previous = 0;
    let position = viewport.scrollLeft;
    const tick = (now: number) => {
      const elapsed = previous ? Math.min(now - previous, 50) : 0;
      previous = now;
      const state = interaction.current;
      if (reducedMotion.matches || state.hovered || state.focused || state.touching || drag.current || now < state.resumeAt || document.hidden) {
        position = viewport.scrollLeft;
      } else {
        const width = group.getBoundingClientRect().width;
        if (width > 0 && viewport.scrollWidth > viewport.clientWidth) {
          position += elapsed * width / 90_000;
          if (position >= width) position -= width;
          viewport.scrollLeft = position;
        }
      }
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [artists.length]);

  const pause = () => { interaction.current.resumeAt = performance.now() + 4_000; };
  if (artists.length < 2) return null;
  return (
    <section className="relative pb-24" aria-labelledby="artist-marquee-heading">
      <div className="mx-auto max-w-6xl px-5 sm:px-10">
        <h2 id="artist-marquee-heading" className="text-center text-3xl sm:text-4xl font-bold tracking-normal">
          Meet the <span className="text-primary">Artists</span>
        </h2>
        <p className="mt-3 text-center text-sm text-muted-foreground">
          Real independent artists building their sound on Tunevio right now.
        </p>
      </div>
      <div
        ref={viewportRef}
        className="artist-marquee-viewport mt-10 overflow-x-auto overflow-y-hidden"
        role="region"
        aria-label="Meet the Artists"
        tabIndex={0}
        onMouseEnter={() => { interaction.current.hovered = true; }}
        onMouseLeave={() => { interaction.current.hovered = false; }}
        onFocusCapture={() => { interaction.current.focused = true; }}
        onBlurCapture={(event) => {
          if (!event.currentTarget.contains(event.relatedTarget)) interaction.current.focused = false;
        }}
        onWheel={pause}
        onTouchStart={() => { interaction.current.touching = true; pause(); }}
        onTouchEnd={() => { interaction.current.touching = false; pause(); }}
        onTouchCancel={() => { interaction.current.touching = false; pause(); }}
        onKeyDown={pause}
        onDragStart={(event) => event.preventDefault()}
        onPointerDown={(event) => {
          pause();
          suppressClick.current = false;
          if (event.pointerType === "mouse" && event.button === 0) {
            drag.current = { x: event.clientX, left: event.currentTarget.scrollLeft, moved: false };
          }
        }}
        onPointerMove={(event) => {
          const active = drag.current;
          if (!active) return;
          const distance = event.clientX - active.x;
          if (Math.abs(distance) > 6 && !active.moved) {
            active.moved = true;
            event.currentTarget.setPointerCapture(event.pointerId);
          }
          if (active.moved) {
            event.preventDefault();
            suppressClick.current = true;
            event.currentTarget.scrollLeft = active.left - distance;
          }
        }}
        onPointerUp={() => { drag.current = null; pause(); }}
        onPointerCancel={() => { drag.current = null; pause(); }}
        onLostPointerCapture={() => { drag.current = null; }}
        onClickCapture={(event) => {
          if (suppressClick.current) {
            event.preventDefault();
            event.stopPropagation();
            suppressClick.current = false;
          }
        }}
      >
        <div className="artist-marquee flex w-max">
          <div ref={firstGroupRef} className="flex shrink-0 gap-4 pr-4">
            {artists.map((a) => <ArtistTile key={a.id} artist={a} />)}
          </div>
          <div aria-hidden="true" className="flex shrink-0 gap-4 pr-4">
            {artists.map((a) => <ArtistTile key={`dup-${a.id}`} artist={a} tabbable={false} />)}
          </div>
        </div>
      </div>
    </section>
  );
}
