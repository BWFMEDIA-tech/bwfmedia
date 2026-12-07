import { useServerFn } from "@tanstack/react-start";
import { useQuery } from "@tanstack/react-query";
import {
  Area, AreaChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis,
} from "recharts";
import { Headphones, Music2, Users, Waves } from "lucide-react";
import { getLabelAnalytics, type LabelContext } from "@/lib/label-command.functions";
import {
  EmptyState, LabelAvatar, LabelCard, LabelStat, RangePicker, SectionHeader, Trend, compactNum,
} from "./command-shell";

const tooltipStyle = { background: "var(--popover)", border: "1px solid var(--border)", borderRadius: 8, fontSize: 12 };

function shortDate(value: string) {
  const d = new Date(`${value}T00:00:00`);
  return Number.isNaN(d.getTime()) ? value : d.toLocaleDateString(undefined, { month: "short", day: "numeric" });
}

export function LabelAnalytics({
  context, days, onDaysChange,
}: {
  context: LabelContext;
  days: number;
  onDaysChange: (days: number) => void;
}) {
  const runAnalytics = useServerFn(getLabelAnalytics);
  const q = useQuery({
    queryKey: ["label-analytics", context.label.id, days],
    queryFn: () => runAnalytics({ data: { labelId: context.label.id, days } }),
    retry: false,
  });

  return (
    <div>
      <SectionHeader
        title="Analytics"
        subtitle="Qualified streams only — the same events the royalty engine counts."
        action={<RangePicker days={days} onChange={onDaysChange} />}
      />

      {q.isError ? (
        <EmptyState text={(q.error as any)?.message ?? "Could not load analytics"} />
      ) : !q.data ? (
        <div className="space-y-3">
          <div className="grid gap-3 sm:grid-cols-4">{[0, 1, 2, 3].map((k) => <div key={k} className="h-28 animate-pulse rounded-2xl bg-white/5" />)}</div>
          <div className="h-64 animate-pulse rounded-2xl bg-white/5" />
        </div>
      ) : (
        <>
          <div className="mb-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <LabelStat label="Streams" value={compactNum(q.data.totalStreams)} icon={Waves} trend={q.data.previousStreams ? ((q.data.totalStreams - q.data.previousStreams) / q.data.previousStreams) * 100 : null} />
            <LabelStat label="Unique Listeners" value={compactNum(q.data.uniqueListeners)} icon={Users} />
            <LabelStat label="Full Listens" value={compactNum(q.data.fullListens)} icon={Headphones} />
            <LabelStat label="Roster Artists" value={String(q.data.artists.length)} icon={Music2} />
          </div>

          <LabelCard title={`Streams over the last ${q.data.days} days`}>
            {q.data.series.length === 0 ? (
              <EmptyState text="No qualified streams recorded in this period." />
            ) : (
              <div className="h-[280px] w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={q.data.series} margin={{ top: 8, right: 10, left: -18, bottom: 0 }}>
                    <defs>
                      <linearGradient id="label-analytics-fill" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0%" stopColor="var(--brand-blue)" stopOpacity={0.5} />
                        <stop offset="100%" stopColor="var(--brand-blue)" stopOpacity={0.02} />
                      </linearGradient>
                    </defs>
                    <CartesianGrid stroke="rgba(255,255,255,0.06)" vertical={false} />
                    <XAxis dataKey="date" tick={{ fill: "var(--muted-foreground)", fontSize: 10 }} tickFormatter={shortDate} />
                    <YAxis tick={{ fill: "var(--muted-foreground)", fontSize: 10 }} tickFormatter={(v) => compactNum(Number(v))} />
                    <Tooltip contentStyle={tooltipStyle} />
                    <Area type="monotone" dataKey="streams" stroke="var(--brand-cyan)" strokeWidth={2.5} fill="url(#label-analytics-fill)" />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            )}
          </LabelCard>

          <div className="mt-4 grid gap-4 xl:grid-cols-2">
            <LabelCard title="By artist">
              {q.data.artists.length === 0 ? (
                <EmptyState text="No artist stream data in this period." />
              ) : (
                <ul className="space-y-2">
                  {q.data.artists.map((a) => (
                    <li key={a.artist_id} className="flex items-center gap-3 rounded-xl border border-white/8 bg-black/30 p-2.5">
                      <LabelAvatar src={a.profile?.avatar_url} name={a.profile?.display_name} size={30} />
                      <span className="min-w-0 flex-1 truncate text-xs font-bold text-bone">{a.profile?.display_name ?? "Artist"}</span>
                      <span className="text-[11px] text-bone/40">{compactNum(a.listeners)} listeners</span>
                      <span className="text-xs font-bold text-brand-cyan">{compactNum(a.streams)}</span>
                    </li>
                  ))}
                </ul>
              )}
            </LabelCard>

            <LabelCard title="By track">
              {q.data.tracks.length === 0 ? (
                <EmptyState text="No track-level stream data in this period." />
              ) : (
                <ul className="max-h-[420px] space-y-2 overflow-y-auto pr-1">
                  {q.data.tracks.map((t) => (
                    <li key={t.id} className="flex items-center gap-3 rounded-xl border border-white/8 bg-black/30 p-2.5">
                      {t.coverUrl ? (
                        <img src={t.coverUrl} alt="" data-crop="cover" className="tv-square-artwork h-9 w-9 rounded-md object-cover" />
                      ) : (
                        <span className="h-9 w-9 rounded-md bg-white/10" />
                      )}
                      <span className="min-w-0 flex-1 truncate text-xs font-bold text-bone">{t.title}</span>
                      <span className="text-[11px] text-bone/40">{compactNum(t.fullListens)} full</span>
                      <span className="text-xs font-bold text-brand-cyan">{compactNum(t.streams)}</span>
                    </li>
                  ))}
                </ul>
              )}
            </LabelCard>
          </div>
        </>
      )}
    </div>
  );
}
