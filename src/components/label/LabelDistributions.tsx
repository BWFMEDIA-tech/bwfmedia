import { Link } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useQuery } from "@tanstack/react-query";
import { Globe2 } from "lucide-react";
import { getLabelReleases, type LabelContext } from "@/lib/label-command.functions";
import { EmptyState, LabelCard, RangePicker, SectionHeader, compactNum } from "./command-shell";

const STATUS_STYLES: Record<string, string> = {
  draft: "bg-white/10 text-bone/60",
  submitted: "bg-amber-500/15 text-amber-300",
  approved: "bg-emerald-500/15 text-emerald-300",
  rejected: "bg-red-500/15 text-red-300",
  live: "bg-brand-blue/25 text-brand-cyan",
};

export function LabelDistributions({
  context, days, onDaysChange,
}: {
  context: LabelContext;
  days: number;
  onDaysChange: (days: number) => void;
}) {
  const runReleases = useServerFn(getLabelReleases);
  const q = useQuery({
    queryKey: ["label-releases", context.label.id, days],
    queryFn: () => runReleases({ data: { labelId: context.label.id, days } }),
    retry: false,
  });

  const rows = q.data ?? [];
  const live = rows.filter((r) => r.status === "live").length;
  const pending = rows.filter((r) => r.status === "submitted" || r.status === "draft").length;
  const delivered = rows.filter((r) => !!r.delivered_at).length;

  return (
    <div>
      <SectionHeader
        title="Distributions"
        subtitle="Where each roster release stands with stores and streaming platforms."
        action={<RangePicker days={days} onChange={onDaysChange} />}
      />

      <div className="mb-4 grid gap-3 sm:grid-cols-3">
        <div className="rounded-2xl border border-white/10 bg-white/[0.03] p-4">
          <p className="text-[11px] uppercase tracking-[0.14em] text-bone/40">Live</p>
          <p className="mt-1 text-2xl font-black text-success">{live}</p>
        </div>
        <div className="rounded-2xl border border-white/10 bg-white/[0.03] p-4">
          <p className="text-[11px] uppercase tracking-[0.14em] text-bone/40">In review</p>
          <p className="mt-1 text-2xl font-black text-amber-300">{pending}</p>
        </div>
        <div className="rounded-2xl border border-white/10 bg-white/[0.03] p-4">
          <p className="text-[11px] uppercase tracking-[0.14em] text-bone/40">Delivered</p>
          <p className="mt-1 text-2xl font-black text-brand-cyan">{delivered}</p>
        </div>
      </div>

      <LabelCard
        title={`Release feed (${rows.length})`}
        action={
          <Link to="/distribution" className="text-xs font-semibold text-brand-cyan hover:underline">
            Open distribution
          </Link>
        }
      >
        {q.isError ? (
          <EmptyState text={(q.error as any)?.message ?? "Could not load distribution status"} />
        ) : !q.data ? (
          <div className="space-y-2">{[0, 1, 2].map((k) => <div key={k} className="h-24 animate-pulse rounded-xl bg-white/5" />)}</div>
        ) : rows.length === 0 ? (
          <EmptyState text="No releases submitted by your roster yet." />
        ) : (
          <ul className="space-y-3">
            {rows.map((r) => (
              <li key={r.id} className="rounded-xl border border-white/8 bg-black/30 p-3">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="min-w-0">
                    <p className="truncate text-sm font-bold text-bone">{r.title}</p>
                    <p className="truncate text-[11px] text-bone/40">{r.artist_name} · {r.release_type}</p>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className={`rounded-full px-2 py-1 text-[11px] font-semibold capitalize ${STATUS_STYLES[r.status] ?? "bg-white/10 text-bone/60"}`}>
                      {r.status}
                    </span>
                    <span className="text-[11px] text-bone/45">{compactNum(r.streams)} streams</span>
                  </div>
                </div>
                <dl className="mt-3 grid gap-2 text-[11px] sm:grid-cols-4">
                  <div><dt className="text-bone/35">Destinations</dt><dd className="truncate text-bone/75">{r.dsp_targets?.length ? r.dsp_targets.join(", ") : "None selected yet"}</dd></div>
                  <div><dt className="text-bone/35">Territories</dt><dd className="truncate text-bone/75">{r.territories ?? "Not set"}</dd></div>
                  <div><dt className="text-bone/35">UPC</dt><dd className="truncate text-bone/75">{r.upc ?? "Not assigned"}</dd></div>
                  <div>
                    <dt className="text-bone/35">Delivered</dt>
                    <dd className="truncate text-bone/75">{r.delivered_at ? new Date(r.delivered_at).toLocaleDateString(undefined, { month: "short", day: "numeric", year: "numeric" }) : "Not delivered"}</dd>
                  </div>
                </dl>
                {r.takedown_status && r.takedown_status !== "none" ? (
                  <p className="mt-2 text-[11px] text-amber-300">Takedown: {r.takedown_status}</p>
                ) : null}
              </li>
            ))}
          </ul>
        )}
      </LabelCard>

      <p className="mt-3 flex items-center gap-1.5 text-[11px] text-bone/35">
        <Globe2 className="h-3 w-3" />
        Delivery, review and takedown actions stay in the existing distribution workflow.
      </p>
    </div>
  );
}
