import { useEffect, useState } from "react";
import { AlertCircle, Loader2 } from "lucide-react";
import { useServerFn } from "@tanstack/react-start";
import { listMyStreamPlatformConnections, listStreamDestinations } from "@/lib/stream-platforms.functions";
import { getPlatform, isStreamPlatformKey, STREAM_PLATFORMS, type StreamPlatformKey } from "@/lib/stream-platforms/registry";

// Renders the existing destination list. Tunevio is always checked; external
// platforms are checkable when their own connection has been saved.
export function StreamDestinationSelector({
  selected,
  onChange,
  onWantsConnect,
  refreshKey = 0,
}: {
  selected: StreamPlatformKey[];
  onChange: (next: StreamPlatformKey[]) => void;
  onWantsConnect?: () => void;
  refreshKey?: number;
}) {
  const [connected, setConnected] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);
  const list = useServerFn(listMyStreamPlatformConnections);

  useEffect(() => {
    let active = true;
    setLoading(true);
    void list()
      .then((rows) => {
        if (active) setConnected((rows as { platform: string }[]).map((row) => row.platform));
      })
      .catch(() => {
        if (active) setConnected([]);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [refreshKey]);

  function toggle(key: StreamPlatformKey) {
    onChange(selected.includes(key) ? selected.filter((item) => item !== key) : [...selected, key]);
  }

  return (
    <div aria-label="Select streaming destinations" className="rounded-lg border border-border bg-card p-3 text-card-foreground">
      <div className="mb-2 text-xs font-bold uppercase tracking-wider text-muted-foreground">
        Select streaming destinations
      </div>
      <div className="space-y-1.5">
        <label className="flex items-center gap-2 text-sm">
          <input type="checkbox" checked disabled className="h-3.5 w-3.5 accent-primary" />
          <span className="font-semibold">Tunevio</span>
          <span className="text-[10px] uppercase tracking-wider text-muted-foreground">default</span>
        </label>
        {loading ? (
          <div className="flex items-center gap-2 text-xs text-muted-foreground">
            <Loader2 className="h-3 w-3 animate-spin" /> Loading platforms…
          </div>
        ) : (
          STREAM_PLATFORMS.map((platform) => {
            const isConnected = connected.includes(platform.key);
            const isSelected = selected.includes(platform.key);
            return (
              <div key={platform.key} className="flex items-center justify-between gap-2 text-sm">
                <label className={`flex items-center gap-2 ${isConnected && platform.supportsBroadcast ? "" : "text-muted-foreground"}`}>
                  <input
                    type="checkbox"
                    disabled={!isConnected || !platform.supportsBroadcast}
                    checked={isSelected && isConnected && platform.supportsBroadcast}
                    onChange={() => toggle(platform.key)}
                    className="h-3.5 w-3.5 accent-primary"
                  />
                  <span>{platform.label}</span>
                  {isConnected && !platform.supportsBroadcast && <span className="text-[10px] text-muted-foreground">link only</span>}
                </label>
                {!isConnected && (
                  <button
                    type="button"
                    onClick={onWantsConnect}
                    aria-label={`Set up ${platform.label}`}
                    className="text-[10px] font-bold uppercase tracking-wider text-primary hover:underline"
                  >
                    Connect
                  </button>
                )}
              </div>
            );
          })
        )}
      </div>
      <p className="mt-2 text-[10px] leading-relaxed text-muted-foreground">
        Instagram Live, Kick and X send independently. If one fails, your Tunevio broadcast stays live.
      </p>
    </div>
  );
}

const DEST_KEY = "tunevio:stream-destinations";
export function readSavedDestinations(): StreamPlatformKey[] {
  try {
    const value: unknown = JSON.parse(localStorage.getItem(DEST_KEY) ?? "[]");
    return Array.isArray(value)
      ? value.filter((item): item is StreamPlatformKey => typeof item === "string" && isStreamPlatformKey(item))
      : [];
  } catch {
    return [];
  }
}

export function writeSavedDestinations(destinations: StreamPlatformKey[]) {
  try {
    localStorage.setItem(DEST_KEY, JSON.stringify(destinations));
  } catch {
    // Storage can be unavailable in private browsing; the current selection still works.
  }
}

export function SavedStreamDestinations() {
  const [selected, setSelected] = useState<StreamPlatformKey[]>([]);
  useEffect(() => {
    setSelected(readSavedDestinations());
  }, []);
  return (
    <StreamDestinationSelector
      selected={selected}
      onChange={(next) => {
        setSelected(next);
        writeSavedDestinations(next);
      }}
    />
  );
}

type DestinationStatusRow = {
  id: string;
  platform: string;
  status: "pending" | "live" | "failed" | "disconnected" | "ended";
  error_message: string | null;
};

const statusLabels = {
  pending: "Connecting",
  live: "Live",
  failed: "Failed",
  disconnected: "Disconnected",
  ended: "Ended",
};

export function StreamDestinationStatusList({ streamId }: { streamId: string }) {
  const [rows, setRows] = useState<DestinationStatusRow[]>([]);
  const [unavailable, setUnavailable] = useState(false);
  const list = useServerFn(listStreamDestinations);

  useEffect(() => {
    let active = true;
    const refresh = async () => {
      try {
        const result = await list({ data: { streamId } });
        if (!active) return;
        setRows(result as DestinationStatusRow[]);
        setUnavailable(false);
      } catch {
        if (active) setUnavailable(true);
      }
    };
    void refresh();
    const timer = window.setInterval(() => void refresh(), 10_000);
    return () => {
      active = false;
      window.clearInterval(timer);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [streamId]);

  if (!rows.length) {
    return unavailable ? (
      <p className="flex items-center gap-2 rounded-lg border border-border bg-card p-3 text-xs text-muted-foreground">
        <AlertCircle className="h-4 w-4" /> External destination status is temporarily unavailable. Tunevio remains live.
      </p>
    ) : null;
  }

  return (
    <section aria-label="External destination status" className="rounded-lg border border-border bg-card p-3 text-card-foreground">
      <h2 className="mb-2 text-xs font-bold uppercase tracking-wider text-muted-foreground">External destinations</h2>
      <div className="grid gap-2 sm:grid-cols-2">
        {rows.map((row) => (
          <div key={row.id} className="rounded-md border border-border bg-background/40 p-2.5">
            <div className="flex items-center justify-between gap-2 text-xs">
              <span className="font-semibold">{getPlatform(row.platform)?.label ?? row.platform}</span>
              <span className={row.status === "live" ? "font-bold text-primary" : row.status === "failed" || row.status === "disconnected" ? "font-bold text-destructive" : "text-muted-foreground"}>
                {row.status === "pending" && <Loader2 className="mr-1 inline h-3 w-3 animate-spin" />}
                {statusLabels[row.status]}
              </span>
            </div>
            {row.error_message && <p className="mt-1 text-[11px] leading-relaxed text-muted-foreground">{row.error_message}</p>}
          </div>
        ))}
      </div>
    </section>
  );
}
