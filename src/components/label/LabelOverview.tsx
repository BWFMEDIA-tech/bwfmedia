import { Link } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useQuery } from "@tanstack/react-query";
import {
  Area, AreaChart, Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis,
} from "recharts";
import {
  BarChart3, CircleDollarSign, Disc3, FileText, Globe2, Headphones, Music2,
  Plus, UserPlus, Users, Wallet,
} from "lucide-react";
import { getLabelOverview, type LabelContext } from "@/lib/label-command.functions";
import {
  EmptyState, LabelAvatar, LabelCard, LabelStat, RangePicker, Trend, compactNum, money,
  type LabelSection,
} from "./command-shell";

const tooltipStyle = {
  background: "var(--popover)",
  border: "1px solid var(--border)",
  borderRadius: 8,
  fontSize: 12,
};

function shortDate(value: string) {
  const d = new Date(`${value}T00:00:00`);
  return Number.isNaN(d.getTime()) ? value : d.toLocaleDateString(undefined, { month: "short", day: "numeric" });
}

function QuickAction({
  icon: Icon, label, to, onClick,
}: {
  icon: typeof Plus;
  label: string;
  to?: { to: string; params?: Record<string, string>; search?: Record<string, unknown> };
  onClick?: () => void;
}) {
  const inner = (
    <>
      <Icon className="h-4 w-4 text-brand-cyan" />
      <span className="text-xs font-semibold text-bone/80">{label}</span>
    </>
  );
  const className =
    "flex flex-col items-center justify-center gap-2 rounded-xl border border-white/10 bg-black/30 px-2 py-4 text-center transition hover:border-brand-cyan/40 hover:bg-white/5";
  if (to) {
    return (
      <Link to={to.to as any} params={to.params as any} search={to.search as any} className={className}>
        {inner}
      </Link>
    );
  }
  return (
    <button type="button" onClick={onClick} className={className}>
      {inner}
    </button>
  );
}

export function LabelOverview({
  context, days, onDaysChange, onInviteArtist,
}: {
  context: LabelContext;
  days: number;
  onDaysChange: (days: number) => void;
  onInviteArtist: () => void;
}) {
  const runOverview = useServerFn(getLabelOverview);
  const q = useQuery({
    queryKey: ["label-overview", context.label.id, days],
    queryFn: () => runOverview({ data: { labelId: context.label.id, days } }),
    retry: false,
  });

  const go = (section: LabelSection) => ({
    to: "/labels/$labelId" as const,
    params: { labelId: context.label.id },
    search: { section, days },
  });

  if (q.isError) {
    return <EmptyState text={(q.error as any)?.message ?? "Could not load the label overview"} />;
  }
  if (!q.data) {
    return <div className="grid gap-3 sm:grid-cols-3 lg:grid-cols-5">{[0, 1, 2, 3, 4].map((k) => <div key={k} className="h-28 animate-pulse rounded-2xl bg-white/5" />)}</div>;
  }

  const d = q.data;

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-bone/45">Qualified streams and earnings for your active roster.</p>
        <RangePicker days={days} onChange={onDaysChange} />
      </div>

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
        <LabelStat label="Total Artists" value={String(d.kpis.artists)} icon={Users} trend={d.kpis.newArtistsThisMonth ? null : null} hint={`${d.kpis.newArtistsThisMonth} new this month`} />
        <LabelStat label="Total Releases" value={String(d.kpis.releases)} icon={Disc3} hint={`${d.kpis.newReleasesThisMonth} new this month`} />
        <LabelStat label="Total Streams" value={compactNum(d.kpis.streams)} icon={Headphones} trend={d.kpis.streamsTrendPct} />
        <LabelStat label="Total Earnings" value={money(d.kpis.earningsCents)} icon={CircleDollarSign} trend={d.kpis.earningsTrendPct} />
        <LabelStat label="Pending Royalties" value={money(d.kpis.pendingCents)} icon={Wallet} hint="Available to pay out" />
      </div>

      <div className="grid gap-4 xl:grid-cols-3">
        <LabelCard
          title="Artist Roster"
          action={context.can.manageRoster ? (
            <Link to="/labels/$labelId" params={{ labelId: context.label.id }} search={{ section: "artists", days }} className="text-xs font-semibold text-brand-cyan hover:underline">
              View All
            </Link>
          ) : null}
        >
          {d.rosterPreview.length === 0 ? (
            <EmptyState text="No artists on the roster yet. Invite your first artist to see their releases and streams here." />
          ) : (
            <ul className="space-y-2.5">
              {d.rosterPreview.map((a) => (
                <li key={a.id} className="flex items-center gap-3 rounded-xl border border-white/8 bg-black/30 p-2.5">
                  <LabelAvatar src={a.profile?.avatar_url} name={a.profile?.display_name} size={36} />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-bold text-bone">{a.profile?.display_name ?? "Artist"}</p>
                    <p className="text-[11px] capitalize text-bone/40">{a.status}</p>
                  </div>
                  <div className="text-right">
                    <p className="text-xs font-bold text-bone">{a.releases}</p>
                    <p className="text-[10px] uppercase tracking-wider text-bone/35">Releases</p>
                  </div>
                  <div className="text-right">
                    <p className="text-xs font-bold text-brand-cyan">{compactNum(a.streams)}</p>
                    <p className="text-[10px] uppercase tracking-wider text-bone/35">Streams</p>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </LabelCard>

        <LabelCard title="Streams Overview">
          <div className="mb-3">
            <p className="text-2xl font-black text-bone">{d.kpis.streams.toLocaleString()}</p>
            <p className="text-[11px] text-bone/40">Total streams</p>
            <Trend pct={d.kpis.streamsTrendPct} />
          </div>
          {d.series.length === 0 ? (
            <EmptyState text="No qualified streams recorded in this period." />
          ) : (
            <div className="h-[190px] w-full">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={d.series} margin={{ top: 6, right: 6, left: -22, bottom: 0 }}>
                  <defs>
                    <linearGradient id="label-stream-fill" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor="var(--brand-blue)" stopOpacity={0.55} />
                      <stop offset="100%" stopColor="var(--brand-blue)" stopOpacity={0.02} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid stroke="rgba(255,255,255,0.06)" vertical={false} />
                  <XAxis dataKey="date" tick={{ fill: "var(--muted-foreground)", fontSize: 10 }} tickFormatter={shortDate} />
                  <YAxis tick={{ fill: "var(--muted-foreground)", fontSize: 10 }} tickFormatter={(v) => compactNum(Number(v))} />
                  <Tooltip contentStyle={tooltipStyle} />
                  <Area type="monotone" dataKey="streams" stroke="var(--brand-cyan)" strokeWidth={2.5} fill="url(#label-stream-fill)" />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          )}
          <div className="mt-3 text-center">
            <Link to="/labels/$labelId" params={{ labelId: context.label.id }} search={{ section: "analytics", days }} className="text-xs font-semibold text-brand-cyan hover:underline">
              View Full Analytics
            </Link>
          </div>
        </LabelCard>

        <LabelCard
          title="Recent Releases"
          action={context.can.viewReleases ? (
            <Link to="/labels/$labelId" params={{ labelId: context.label.id }} search={{ section: "releases", days }} className="text-xs font-semibold text-brand-cyan hover:underline">
              View All
            </Link>
          ) : null}
        >
          {d.releases.length === 0 ? (
            <EmptyState text="No releases from your roster yet." />
          ) : (
            <ul className="space-y-2.5">
              {d.releases.slice(0, 5).map((r) => (
                <li key={r.id} className="flex items-center gap-3 rounded-xl border border-white/8 bg-black/30 p-2.5">
                  {r.artwork_url ? (
                    <img src={r.artwork_url} alt="" data-crop="cover" className="tv-square-artwork h-11 w-11 rounded-lg object-cover" />
                  ) : (
                    <span className="flex h-11 w-11 items-center justify-center rounded-lg bg-white/10">
                      <Music2 className="h-4 w-4 text-bone/30" />
                    </span>
                  )}
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-bold text-bone">{r.title}</p>
                    <p className="truncate text-[11px] text-bone/40">{r.artist_name}</p>
                    <p className="text-[10px] text-bone/30">
                      {r.release_date ? new Date(r.release_date).toLocaleDateString(undefined, { month: "short", day: "numeric", year: "numeric" }) : "No date set"}
                    </p>
                  </div>
                  <div className="text-right">
                    <p className="text-xs font-bold text-brand-cyan">{compactNum(r.streams)}</p>
                    <p className="text-[10px] uppercase tracking-wider text-bone/35">Streams</p>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </LabelCard>
      </div>

      <div className="grid gap-4 xl:grid-cols-3">
        <LabelCard title="Earnings Overview">
          {!context.can.viewEarnings ? (
            <EmptyState text="Your role does not include financial access." />
          ) : d.earningsHistory.length === 0 ? (
            <EmptyState text="No royalties recorded for your roster yet." />
          ) : (
            <>
              <div className="mb-3">
                <p className="text-2xl font-black text-bone">{money(d.kpis.earningsCents)}</p>
                <p className="text-[11px] text-bone/40">Total Earnings</p>
                <Trend pct={d.kpis.earningsTrendPct} />
              </div>
              <div className="h-[190px] w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={d.earningsHistory} margin={{ top: 6, right: 6, left: -22, bottom: 0 }}>
                    <CartesianGrid stroke="rgba(255,255,255,0.06)" vertical={false} />
                    <XAxis dataKey="month" tick={{ fill: "var(--muted-foreground)", fontSize: 10 }} />
                    <YAxis tick={{ fill: "var(--muted-foreground)", fontSize: 10 }} tickFormatter={(v) => `$${compactNum(Number(v) / 100)}`} />
                    <Tooltip contentStyle={tooltipStyle} formatter={(value: any) => [money(Number(value)), "Earnings"]} />
                    <Bar dataKey="total_cents" fill="var(--brand-blue)" radius={[6, 6, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </>
          )}
        </LabelCard>

        <LabelCard title="Top Performing Artists">
          {d.topArtists.length === 0 ? (
            <EmptyState text="No stream data for your roster in this period." />
          ) : (
            <ol className="space-y-3">
              {d.topArtists.map((a, i) => {
                const max = d.topArtists[0]?.streams || 1;
                return (
                  <li key={a.artist_id} className="flex items-center gap-3">
                    <span className="w-4 text-xs font-black text-bone/35">{i + 1}</span>
                    <LabelAvatar src={a.profile?.avatar_url} name={a.profile?.display_name} size={30} />
                    <span className="w-24 truncate text-xs font-semibold text-bone">{a.profile?.display_name ?? "Artist"}</span>
                    <span className="h-1.5 flex-1 overflow-hidden rounded-full bg-white/8">
                      <span className="block h-full rounded-full bg-brand-blue" style={{ width: `${Math.max(4, (a.streams / max) * 100)}%` }} />
                    </span>
                    <span className="w-14 text-right text-xs font-bold text-brand-cyan">{compactNum(a.streams)}</span>
                  </li>
                );
              })}
            </ol>
          )}
        </LabelCard>

        <LabelCard title="Quick Actions">
          <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3">
            <QuickAction icon={UserPlus} label="Invite New Artist" onClick={context.can.manageRoster ? onInviteArtist : undefined} />
            <QuickAction icon={Disc3} label="Create Release" to={{ to: "/distribution", params: undefined, search: undefined }} />
            <QuickAction icon={CircleDollarSign} label="View Royalties" to={go("royalties")} />
            <QuickAction icon={FileText} label="Upload Contract" to={go("contracts")} />
            <QuickAction icon={Globe2} label="Distribute Music" to={go("distributions")} />
            <QuickAction icon={BarChart3} label="Label Analytics" to={go("analytics")} />
          </div>
          <p className="mt-3 text-[11px] text-bone/35">
            Every number above comes from your roster's real activity — nothing is estimated.
          </p>
        </LabelCard>
      </div>
    </div>
  );
}
