import { Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { ArrowRight, Mic2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { MicDropCountdown } from "@/components/artist/MicDropCountdown";
import { getPublicMicDropSchedule } from "@/lib/events.functions";
import { formatMicDropDate } from "@/lib/mic-drop";
import studioImage from "@/assets/mic-drop-studio.jpg";

export function MicDropHomeSection() {
  const query = useQuery({
    queryKey: ["public-mic-drop-schedule"], queryFn: () => getPublicMicDropSchedule(),
    staleTime: 30_000, refetchInterval: 60_000,
  });
  const event = query.data;
  return (
    <section aria-label="Upcoming Mic Drop" className="relative isolate overflow-hidden border-y border-border py-7">
      <img src={studioImage} alt="" loading="lazy" className="absolute inset-0 -z-20 h-full w-full object-cover object-right" />
      <div className="absolute inset-0 -z-10 bg-background/90" />
      <div className="grid min-w-0 gap-6 px-4 sm:px-6 lg:grid-cols-[minmax(0,1fr)_minmax(280px,400px)] lg:items-center">
        <div className="min-w-0">
          <p className="mb-2 flex items-center gap-2 text-xs font-semibold text-brand-cyan"><Mic2 className="h-4 w-4" />NEXT ON TUNEVIO</p>
          <h2 className="text-3xl font-extrabold text-brand-silver">MIC DROP</h2>
          {event ? <>
            <p className="mt-2 break-words font-semibold">{event.title}</p>
            <p className="mt-2 text-sm text-muted-foreground">{formatMicDropDate(event.starts_at)}</p>
            {event.location && <p className="mt-1 break-words text-sm text-muted-foreground">{event.location}</p>}
          </> : <p className="mt-3 text-sm text-muted-foreground">{query.isPending ? "Loading event schedule…" : query.isError ? "Event schedule temporarily unavailable" : "Next event schedule coming soon"}</p>}
          <Button asChild variant="outline" className="mt-5 border-brand-blue text-foreground">
            <Link to="/mic-drop-booking">Mic Drop Booking <ArrowRight className="h-4 w-4" /></Link>
          </Button>
        </div>
        <MicDropCountdown startsAt={event?.starts_at ?? null} />
      </div>
    </section>
  );
}