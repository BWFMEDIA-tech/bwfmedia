import { Link } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { Disc3, Music2 } from "lucide-react";
import { getLabelReleases, type LabelContext } from "@/lib/label-command.functions";
import { EmptyState, LabelCard, RangePicker, SectionHeader, compactNum, type LabelSection } from "./command-shell";

const STATUSES = ["all", "draft", "submitted", "approved", "rejected", "live"] as const;
type StatusFilter = (typeof STATUSES)[number];

const STATUS_STYLES: Record<string, string> = {
  draft: "bg-white/10 text-bone/60",
  submitted: "bg-amber-500/15 text-amber-300",
  approved: "bg-emerald-500/15 text-emerald-300",
  rejected: "bg-red-500/15 text-red-300",
  live: "bg-brand-blue/25 text-brand-cyan",
};

export function LabelReleases({
  context, days, onDaysChange,
}: {
  context: LabelContext;
  days: number;
  onDaysChange: (days: number) => void;
}) {
  const runReleases = useServerFn(getLabelReleases);
  const [filter, setFilter] = useState<StatusFilter>("all");

  const q = useQuery({
    queryKey: ["label-releases", context.label.id, days],
    queryFn: () => runReleases({ data: { labelId: context.label.id, days } }),
    retry: false,
  });

  const rows = (q.data ?? []).filter((r) => filter === "all" || r.status === filter);

  return (
    <div>
      <SectionHeader
        title="Releases"
        subtitle="Every release submitted by artists on your active roster."
        action={
          <div className="flex flex-wrap items-center gap-2">
            <RangePicker days={days} onChange={onDaysChange} />
            <Link
              to="/distribution"
              className="rounded-xl bg-brand-blue px-4 py-2.5 text-xs font-bold text-bone transition hover:brightness-125"
            >
              Create Release
            </Link>
          </div>
        }
      />

      <LabelCard
        title={`Releases (${rows.length})`}
        action={
          <div className="flex flex-wrap gap-1">
            {STATUSES.map((s) => (
              <button
                key={s}
                type="button"
                onClick={() => setFilter(s)}
                className={
                  filter === s
                    ? "rounded-full bg-brand-blue px-2.5 py-1 text-[11px] font-bold capitalize text-bone"
                    : "rounded-full border border-white/10 px-2.5 py-1 text-[11px] font-semibold capitalize text-bone/50 hover:text-bone"
                }
              >
                {s}
              </button>
            ))}
          </div>
        }
      >
        {q.isError ? (
          <EmptyState text={(q.error as any)?.message ?? "Could not load releases"} />
        ) : !q.data ? (
          <div className="space-y-2">{[0, 1, 2].map((k) => <div key={k} className="h-16 animate-pulse rounded-xl bg-white/5" />)}</div>
        ) : rows.length === 0 ? (
          <EmptyState text={filter === "all" ? "No releases from your roster yet." : `No ${filter} releases.`} />
        ) : (
          <ul className="space-y-2.5">
            {rows.map((r) => (
              <li key={r.id} className="flex flex-wrap items-center gap-3 rounded-xl border border-white/8 bg-black/30 p-3">
                {r.artwork_url ? (
                  <img src={r.artwork_url} alt="" data-crop="cover" className="tv-square-artwork h-12 w-12 rounded-lg object-cover" />
                ) : (
                  <span className="flex h-12 w-12 items-center justify-center rounded-lg bg-white/10">
                    <Music2 className="h-4 w-4 text-bone/30" />
                  </span>
                )}
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-bold text-bone">{r.title}</p>
                  <p className="truncate text-[11px] text-bone/40">
                    {r.artist_name} · {r.release_type} ·{" "}
                    {r.release_date ? new Date(r.release_date).toLocaleDateString(undefined, { month: "short", day: "numeric", year: "numeric" }) : "no date"}
                  </p>
                </div>
                <span className={`rounded-full px-2 py-1 text-[11px] font-semibold capitalize ${STATUS_STYLES[r.status] ?? "bg-white/10 text-bone/60"}`}>
                  {r.status}
                </span>
                <div className="text-right">
                  <p className="text-xs font-bold text-brand-cyan">{compactNum(r.streams)}</p>
                  <p className="text-[10px] uppercase tracking-wider text-bone/35">Streams</p>
                </div>
              </li>
            ))}
          </ul>
        )}
      </LabelCard>

      <p className="mt-3 text-[11px] text-bone/35">
        Release editing and submission stay in the existing distribution workflow — this list is a live view of
        your roster's releases, not a second catalog.
      </p>
    </div>
  );
}
