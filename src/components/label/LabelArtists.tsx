import { Link } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { toast } from "sonner";
import { Check, Search, X } from "lucide-react";
import { getLabelRoster, type LabelContext } from "@/lib/label-command.functions";
import { setRosterStatus } from "@/lib/labels.functions";
import { EmptyState, LabelAvatar, LabelCard, LabelStat, RangePicker, SectionHeader, compactNum, money } from "./command-shell";

const FILTERS = ["all", "active", "pending", "removed"] as const;
type Filter = (typeof FILTERS)[number];

export function LabelArtists({
  context, days, onDaysChange, onInviteArtist,
}: {
  context: LabelContext;
  days: number;
  onDaysChange: (days: number) => void;
  onInviteArtist: () => void;
}) {
  const qc = useQueryClient();
  const runRoster = useServerFn(getLabelRoster);
  const runStatus = useServerFn(setRosterStatus);
  const [filter, setFilter] = useState<Filter>("all");
  const [term, setTerm] = useState("");

  const q = useQuery({
    queryKey: ["label-roster", context.label.id, days],
    queryFn: () => runRoster({ data: { labelId: context.label.id, days } }),
    retry: false,
  });

  const status = useMutation({
    mutationFn: (v: { id: string; status: "active" | "removed" }) =>
      runStatus({ data: { id: v.id, label_id: context.label.id, status: v.status } }),
    onSuccess: () => {
      toast.success("Roster updated");
      qc.invalidateQueries({ queryKey: ["label-roster", context.label.id] });
      qc.invalidateQueries({ queryKey: ["label-overview", context.label.id] });
    },
    onError: (e: any) => toast.error(e?.message ?? "Could not update the roster"),
  });

  const rows = (q.data ?? []).filter((r) => {
    if (filter !== "all" && r.status !== filter) return false;
    if (!term.trim()) return true;
    const needle = term.trim().toLowerCase();
    return (r.profile?.display_name ?? "").toLowerCase().includes(needle) || r.artist_id.toLowerCase().includes(needle);
  });

  const totals = (q.data ?? []).reduce(
    (acc, r) => (r.status === "active" ? { artists: acc.artists + 1, streams: acc.streams + r.streams, earnings: acc.earnings + r.earningsCents } : acc),
    { artists: 0, streams: 0, earnings: 0 },
  );

  return (
    <div>
      <SectionHeader
        title="Artists"
        subtitle="Every artist with an accepted relationship to this label."
        action={
          <div className="flex flex-wrap items-center gap-2">
            <RangePicker days={days} onChange={onDaysChange} />
            <button
              type="button"
              onClick={onInviteArtist}
              className="rounded-xl bg-brand-blue px-4 py-2.5 text-xs font-bold text-bone transition hover:brightness-125"
            >
              Invite Artist
            </button>
          </div>
        }
      />

      <div className="mb-4 grid gap-3 sm:grid-cols-3">
        <LabelStat label="Active Artists" value={String(totals.artists)} icon={Check} />
        <LabelStat label="Streams" value={compactNum(totals.streams)} icon={Check} />
        <LabelStat label="Earnings" value={money(totals.earnings)} icon={Check} />
      </div>

      <LabelCard
        title={`Roster (${rows.length})`}
        action={
          <div className="flex flex-wrap items-center gap-2">
            <span className="relative">
              <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-bone/35" />
              <input
                value={term}
                onChange={(e) => setTerm(e.target.value)}
                placeholder="Search artists"
                className="w-40 rounded-lg border border-white/10 bg-black/40 py-1.5 pl-8 pr-2 text-xs outline-none focus:border-brand-cyan"
              />
            </span>
            <div className="flex gap-1">
              {FILTERS.map((f) => (
                <button
                  key={f}
                  type="button"
                  onClick={() => setFilter(f)}
                  className={
                    filter === f
                      ? "rounded-full bg-brand-blue px-2.5 py-1 text-[11px] font-bold capitalize text-bone"
                      : "rounded-full border border-white/10 px-2.5 py-1 text-[11px] font-semibold capitalize text-bone/50 hover:text-bone"
                  }
                >
                  {f}
                </button>
              ))}
            </div>
          </div>
        }
      >
        {q.isError ? (
          <EmptyState text={(q.error as any)?.message ?? "Could not load your roster"} />
        ) : !q.data ? (
          <div className="space-y-2">{[0, 1, 2].map((k) => <div key={k} className="h-14 animate-pulse rounded-xl bg-white/5" />)}</div>
        ) : rows.length === 0 ? (
          <EmptyState text={term || filter !== "all" ? "No artists match this search." : "No artists on the roster yet."} />
        ) : (
          <ul className="space-y-2.5">
            {rows.map((r) => (
              <li key={r.id} className="flex flex-wrap items-center gap-3 rounded-xl border border-white/8 bg-black/30 p-3">
                <LabelAvatar src={r.profile?.avatar_url} name={r.profile?.display_name} size={40} />
                <div className="min-w-0 flex-1">
                  <Link to="/artist/$id" params={{ id: r.artist_id }} className="truncate text-sm font-bold text-bone hover:text-brand-cyan">
                    {r.profile?.display_name ?? "Artist"}
                  </Link>
                  <p className="text-[11px] capitalize text-bone/40">
                    {r.status} · joined {new Date(r.created_at).toLocaleDateString(undefined, { month: "short", year: "numeric" })}
                  </p>
                </div>
                <div className="text-right">
                  <p className="text-xs font-bold text-bone">{r.releases}</p>
                  <p className="text-[10px] uppercase tracking-wider text-bone/35">Releases</p>
                </div>
                <div className="text-right">
                  <p className="text-xs font-bold text-brand-cyan">{compactNum(r.streams)}</p>
                  <p className="text-[10px] uppercase tracking-wider text-bone/35">Streams</p>
                </div>
                {context.can.viewEarnings ? (
                  <div className="text-right">
                    <p className="text-xs font-bold text-success">{money(r.earningsCents)}</p>
                    <p className="text-[10px] uppercase tracking-wider text-bone/35">Earnings</p>
                  </div>
                ) : null}
                <div className="flex items-center gap-1.5">
                  {r.status !== "active" ? (
                    <button
                      type="button"
                      onClick={() => status.mutate({ id: r.id, status: "active" })}
                      className="rounded-lg border border-white/10 p-1.5 text-success hover:bg-white/5"
                      aria-label={`Activate ${r.profile?.display_name ?? "artist"}`}
                    >
                      <Check className="h-4 w-4" />
                    </button>
                  ) : null}
                  {r.status !== "removed" ? (
                    <button
                      type="button"
                      onClick={() => status.mutate({ id: r.id, status: "removed" })}
                      className="rounded-lg border border-white/10 p-1.5 text-red-300/80 hover:bg-white/5"
                      aria-label={`Remove ${r.profile?.display_name ?? "artist"}`}
                    >
                      <X className="h-4 w-4" />
                    </button>
                  ) : null}
                </div>
              </li>
            ))}
          </ul>
        )}
      </LabelCard>
    </div>
  );
}
