import { createFileRoute, ClientOnly } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { ChevronRight, Eye, MousePointerClick, UserPlus, Wallet } from "lucide-react";
import { Bar, CartesianGrid, ComposedChart, Legend, Line, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { PageHeader, Card } from "@/components/admin/AdminShell";
import { useAuth } from "@/lib/auth-context";
import { getAdsDashboard } from "@/lib/ads-dashboard.functions";
import {
  ADS_WINDOWS, mergeDaily, ratio, sumCampaigns, adsWindow,
  type AdsCampaignRow, type AdsDashboardData, type AdsProviderResult, type AdsWindowDays,
} from "@/lib/ads-dashboard";

export const Route = createFileRoute("/admin/ads")({
  head: () => ({ meta: [
    { title: "Ads Dashboard — Tunevio Admin" },
    { name: "robots", content: "noindex" },
    { name: "description", content: "Private Tunevio view of Google and Meta ad results, from first view to artist sign-up." },
    { property: "og:title", content: "Ads Dashboard — Tunevio Admin" },
    { property: "og:description", content: "Private Tunevio view of Google and Meta ad results, from first view to artist sign-up." },
    { property: "og:type", content: "website" },
    { name: "twitter:card", content: "summary" },
  ] }),
  component: AdminAds,
});

const PLATFORM: Record<"google" | "meta", string> = { google: "Google Search", meta: "Facebook & Instagram" };
const whole = (n: number) => Math.round(n).toLocaleString("en-US");
const percent = (n: number | null) => (n === null ? "—" : `${(n * 100).toFixed(n < 0.1 ? 2 : 1)}%`);
const shortDate = (iso: string) => new Date(`${iso}T12:00:00Z`).toLocaleDateString("en-US", { month: "short", day: "numeric", timeZone: "UTC" });

function AdminAds() {
  const auth = useAuth();
  const isAdmin = auth.roles.includes("admin");
  const [days, setDays] = useState<AdsWindowDays>(7);
  const load = useServerFn(getAdsDashboard);
  const report = useQuery({
    queryKey: ["admin-ads-dashboard", days],
    queryFn: () => load({ data: { days } }),
    enabled: isAdmin,
    staleTime: 15 * 60 * 1000,
    retry: false,
  });
  const data = report.data;

  const picker = (
    <div className="inline-flex rounded-lg border border-white/10 bg-white/[0.03] p-1" role="group" aria-label="Date range">
      {ADS_WINDOWS.map((option) => (
        <button key={option} type="button" onClick={() => setDays(option)} aria-pressed={days === option}
          className={`min-h-9 rounded-md px-3 text-xs font-semibold transition ${days === option ? "bg-cyan-400 text-black" : "text-white/60 hover:text-white"}`}>
          Last {option} days
        </button>
      ))}
    </div>
  );

  return (
    <>
      <PageHeader title="Ads Dashboard" subtitle="How your ads move people from first view to artist sign-up. Only admins can open this page." actions={picker} />
      {report.isLoading && <Card><p className="text-sm text-white/60">Loading your ad results…</p></Card>}
      {report.error && (
        <Card><p className="text-sm text-red-300">Your ad results could not be loaded. {(report.error as Error).message}</p>
          <button type="button" onClick={() => report.refetch()} className="mt-3 rounded-md border border-white/15 px-3 py-2 text-xs font-semibold hover:bg-white/5">Try again</button></Card>
      )}
      {data && <Report data={data} />}
    </>
  );
}

function Report({ data }: { data: AdsDashboardData }) {
  const sources = [data.google, data.meta];
  const working = sources.filter((s) => s.ok);
  const currencies = [...new Set(working.map((s) => s.currency).filter(Boolean))] as string[];
  const currency = currencies.length === 1 ? currencies[0]! : null;
  const money = (n: number | null, code = currency) =>
    n === null || !code ? "—" : new Intl.NumberFormat("en-US", { style: "currency", currency: code }).format(n);

  const campaigns = working.flatMap((s) => s.campaigns);
  const total = sumCampaigns(campaigns);
  const perPlatform = (pick: (c: AdsCampaignRow) => number, format: (n: number) => string) =>
    (["google", "meta"] as const).map((p) => {
      const source = data[p];
      return `${PLATFORM[p]}: ${source.ok ? format(source.campaigns.reduce((sum, c) => sum + pick(c), 0)) : "unavailable"}`;
    });
  const dates = adsWindow(new Date(`${data.window.until}T12:00:00Z`), data.window.days, "UTC").dates;
  const daily = mergeDaily(dates, ...working.map((s) => s.daily)).map((d) => ({ ...d, label: shortDate(d.date) }));
  const partial = working.length < sources.length;
  const nothingYet = total.impressions === 0 && total.spend === 0;

  const stages = [
    { icon: Eye, title: "Seen", value: whole(total.impressions), hint: "Times an ad was shown", lines: perPlatform((c) => c.impressions, whole), rate: null as string | null },
    { icon: MousePointerClick, title: "Clicked", value: whole(total.clicks), hint: "Clicks through to tunevio.com", lines: perPlatform((c) => c.clicks, whole), rate: `${percent(ratio(total.clicks, total.impressions))} of views` },
    { icon: UserPlus, title: "Signed up", value: whole(total.signups), hint: "Artist sign-ups the ad platforms recorded", lines: perPlatform((c) => c.signups, whole), rate: `${percent(ratio(total.signups, total.clicks))} of clicks` },
  ];

  return (
    <div className="space-y-6">
      {sources.map((source, index) => !source.ok && (
        <div key={index} role="alert" className="rounded-xl border border-amber-400/30 bg-amber-400/10 px-4 py-3 text-sm text-amber-100">
          {PLATFORM[index === 0 ? "google" : "meta"]} numbers are unavailable right now, so they are left out of the totals. {source.error}
        </div>
      ))}

      <p className="text-xs text-white/50">
        {shortDate(data.window.since)} to {shortDate(data.window.until)} (Central Time, today is still in progress){partial ? " · totals cover one platform only" : ""} · updated {new Date(data.fetchedAt).toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" })}
      </p>

      <section aria-label="Ads journey" className="grid gap-3 lg:grid-cols-[1fr_auto_1fr_auto_1fr]">
        {stages.map((stage, index) => (
          <StageBlock key={stage.title} stage={stage} arrow={index > 0} />
        ))}
      </section>

      <section className="grid gap-4 sm:grid-cols-3">
        <Money icon={Wallet} label="Spent" value={money(total.spend)} lines={currency ? [] : perPlatform((c) => c.spend, (n) => n.toFixed(2))} />
        <Money label="Cost per click" value={money(ratio(total.spend, total.clicks))} />
        <Money label="Cost per sign-up" value={money(ratio(total.spend, total.signups))} />
      </section>

      {nothingYet && working.length > 0 && (
        <Card><p className="text-sm text-white/70">No ad has been shown in this period yet. New ads are reviewed first, and Google also needs a payment method before it can start. Numbers appear here once people start seeing your ads.</p></Card>
      )}

      <Card>
        <h2 className="text-sm font-semibold">Day by day</h2>
        <p className="mb-4 mt-1 text-xs text-white/50">Views and clicks per day across both platforms{currency ? `, with spend in ${currency}` : ""}.</p>
        <div className="h-72 w-full">
          <ClientOnly fallback={<div className="h-full rounded-lg bg-white/[0.03]" />}>
            <ResponsiveContainer width="100%" height="100%">
              <ComposedChart data={daily} margin={{ top: 4, right: 4, bottom: 0, left: -12 }}>
                <CartesianGrid stroke="rgba(255,255,255,0.06)" vertical={false} />
                <XAxis dataKey="label" tick={{ fill: "rgba(255,255,255,0.5)", fontSize: 11 }} tickLine={false} axisLine={false} minTickGap={16} />
                <YAxis yAxisId="count" allowDecimals={false} tick={{ fill: "rgba(255,255,255,0.5)", fontSize: 11 }} tickLine={false} axisLine={false} />
                <YAxis yAxisId="spend" orientation="right" hide />
                <Tooltip contentStyle={{ background: "#0d0d18", border: "1px solid rgba(255,255,255,0.12)", borderRadius: 8, fontSize: 12 }} labelStyle={{ color: "#fff" }}
                  formatter={(value: number, name: string) => [name === "Spend" ? money(value) : whole(value), name]} />
                <Legend wrapperStyle={{ fontSize: 12 }} />
                <Bar yAxisId="spend" dataKey="spend" name="Spend" fill="rgba(148,163,184,0.35)" radius={[3, 3, 0, 0]} />
                <Line yAxisId="count" type="monotone" dataKey="impressions" name="Views" stroke="#22d3ee" strokeWidth={2} dot={false} />
                <Line yAxisId="count" type="monotone" dataKey="clicks" name="Clicks" stroke="#3b82f6" strokeWidth={2} dot={false} />
                <Line yAxisId="count" type="monotone" dataKey="signups" name="Sign-ups" stroke="#e2e8f0" strokeWidth={2} dot={false} />
              </ComposedChart>
            </ResponsiveContainer>
          </ClientOnly>
        </div>
      </Card>

      <Card className="!p-0">
        <h2 className="px-5 pt-5 text-sm font-semibold">Campaigns</h2>
        <div className="mt-3 overflow-x-auto">
          <table className="w-full min-w-[720px] text-sm">
            <thead><tr className="border-b border-white/10 text-left text-xs uppercase tracking-wider text-white/45">
              <th className="px-5 py-2 font-medium">Campaign</th><th className="px-3 py-2 font-medium">Status</th>
              <th className="px-3 py-2 text-right font-medium">Daily budget</th><th className="px-3 py-2 text-right font-medium">Views</th>
              <th className="px-3 py-2 text-right font-medium">Clicks</th><th className="px-3 py-2 text-right font-medium">Sign-ups</th>
              <th className="px-5 py-2 text-right font-medium">Spent</th>
            </tr></thead>
            <tbody>
              {(["google", "meta"] as const).flatMap((p) => campaignRows(p, data[p], money))}
            </tbody>
          </table>
        </div>
      </Card>

      <div className="space-y-1 text-xs leading-relaxed text-white/45">
        <p>These are each ad platform's own numbers. Clicks are not the same as website visitors, and the two platforms can both count the same person.</p>
        <p>Sign-ups are new artist accounts reported by the tags on tunevio.com. Visitors in Europe, the UK, Switzerland and Canada, people who opt out of tracking, app users and Apple sign-in sign-ups are not counted, so real sign-ups can be higher.</p>
        <p>Recent days can still change as the platforms finish counting.</p>
      </div>
    </div>
  );
}

function StageBlock({ stage, arrow }: { stage: { icon: typeof Eye; title: string; value: string; hint: string; lines: string[]; rate: string | null }; arrow: boolean }) {
  const Icon = stage.icon;
  return (
    <>
      {arrow && (
        <div className="flex items-center justify-center gap-1 text-xs font-semibold text-cyan-300 lg:flex-col">
          <ChevronRight className="h-4 w-4 rotate-90 lg:rotate-0" />
          <span className="whitespace-nowrap">{stage.rate}</span>
        </div>
      )}
      <Card className="min-w-0">
        <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-white/55"><Icon className="h-4 w-4 text-cyan-300" />{stage.title}</div>
        <div className="mt-2 text-4xl font-bold tabular-nums tracking-tight">{stage.value}</div>
        <p className="mt-1 text-xs text-white/50">{stage.hint}</p>
        <ul className="mt-3 space-y-0.5 border-t border-white/10 pt-3 text-xs text-white/60">{stage.lines.map((line) => <li key={line}>{line}</li>)}</ul>
      </Card>
    </>
  );
}

function Money({ icon: Icon, label, value, lines = [] }: { icon?: typeof Eye; label: string; value: string; lines?: string[] }) {
  return (
    <Card className="!p-4">
      <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-white/55">{Icon && <Icon className="h-4 w-4 text-cyan-300" />}{label}</div>
      <div className="mt-1 text-2xl font-bold tabular-nums">{value}</div>
      {lines.map((line) => <p key={line} className="text-xs text-white/50">{line}</p>)}
    </Card>
  );
}

function campaignRows(provider: "google" | "meta", source: AdsProviderResult, money: (n: number | null, code?: string | null) => string) {
  if (!source.ok) {
    return [<tr key={provider} className="border-b border-white/5"><td className="px-5 py-3 text-white/60" colSpan={7}>{PLATFORM[provider]}: unavailable right now.</td></tr>];
  }
  if (source.campaigns.length === 0) {
    return [<tr key={provider} className="border-b border-white/5"><td className="px-5 py-3 text-white/60" colSpan={7}>{PLATFORM[provider]}: no campaigns.</td></tr>];
  }
  return source.campaigns.map((c) => (
    <tr key={`${provider}-${c.id}`} className="border-b border-white/5 last:border-0">
      <td className="px-5 py-3"><div className="font-medium">{c.name}</div><div className="text-xs text-white/50">{PLATFORM[provider]}</div></td>
      <td className="px-3 py-3"><div>{c.status}</div>{c.notices.map((n) => <div key={n} className="text-xs text-amber-200/80">{n}</div>)}</td>
      <td className="px-3 py-3 text-right tabular-nums">{money(c.dailyBudget, source.currency)}</td>
      <td className="px-3 py-3 text-right tabular-nums">{whole(c.impressions)}</td>
      <td className="px-3 py-3 text-right tabular-nums">{whole(c.clicks)}</td>
      <td className="px-3 py-3 text-right tabular-nums">{whole(c.signups)}</td>
      <td className="px-5 py-3 text-right tabular-nums">{money(c.spend, source.currency)}</td>
    </tr>
  ));
}
