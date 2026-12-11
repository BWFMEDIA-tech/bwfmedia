import { useEffect, useState } from "react";
import { Clock3 } from "lucide-react";
import { micDropCountdown } from "@/lib/mic-drop-countdown";

export function MicDropCountdown({ startsAt }: { startsAt: string | null }) {
  const [now, setNow] = useState<number | null>(null);
  useEffect(() => {
    const update = () => setNow(Date.now());
    update();
    const interval = window.setInterval(update, 1000);
    document.addEventListener("visibilitychange", update);
    return () => {
      window.clearInterval(interval);
      document.removeEventListener("visibilitychange", update);
    };
  }, []);
  const countdown = startsAt && now !== null ? micDropCountdown(startsAt, now) : null;
  const units = [
    { label: "Days", value: countdown?.days },
    { label: "Hours", value: countdown?.hours },
    { label: "Minutes", value: countdown?.minutes },
    { label: "Seconds", value: countdown?.seconds },
  ];
  const clock = now === null ? "—" : new Intl.DateTimeFormat("en-US", {
    timeZone: "America/Chicago", hour: "numeric", minute: "2-digit", second: "2-digit",
    timeZoneName: "short",
  }).format(now);
  return (
    <div className="min-w-0 space-y-3" data-mic-drop-clock>
      <p className="text-xs font-semibold uppercase text-brand-silver">
        {countdown?.reached ? "Scheduled event time reached" : "Countdown to Mic Drop"}
      </p>
      <div role="timer" aria-live="off" aria-label="Mic Drop event countdown" className="grid grid-cols-4 gap-2">
        {units.map(unit => (
          <div key={unit.label} className="min-w-0 border-b-2 border-brand-blue bg-secondary/60 px-1 py-3 text-center">
            <span data-countdown-unit={unit.label} className="block text-2xl font-bold tabular-nums text-brand-cyan sm:text-3xl">
              {unit.value === undefined ? "—" : String(unit.value).padStart(2, "0")}
            </span>
            <span className="mt-1 block text-[10px] text-muted-foreground">{unit.label}</span>
          </div>
        ))}
      </div>
      <p className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-muted-foreground">
        <Clock3 className="h-3.5 w-3.5 shrink-0 text-brand-cyan" />
        Central Time now <time aria-live="off" className="font-medium tabular-nums text-foreground">{clock}</time>
      </p>
    </div>
  );
}