/** Shared, browser-safe shapes and maths for the admin ads dashboard. */

export type AdsProvider = "google" | "meta";
export const ADS_WINDOWS = [7, 14, 30] as const;
export type AdsWindowDays = (typeof ADS_WINDOWS)[number];

export type AdsDailyRow = { date: string; impressions: number; clicks: number; spend: number; signups: number };

export type AdsCampaignRow = {
  provider: AdsProvider;
  id: string;
  name: string;
  status: string;
  notices: string[];
  dailyBudget: number | null;
  impressions: number;
  clicks: number;
  spend: number;
  signups: number;
};

export type AdsProviderResult = {
  /** false means the read failed: its numbers are unknown, not zero. */
  ok: boolean;
  error: string | null;
  currency: string | null;
  campaigns: AdsCampaignRow[];
  daily: AdsDailyRow[];
};

export type AdsDashboardData = {
  window: { since: string; until: string; days: AdsWindowDays };
  timezone: string;
  fetchedAt: string;
  google: AdsProviderResult;
  meta: AdsProviderResult;
};

/** Calendar date (YYYY-MM-DD) in the ad accounts' time zone. */
export function dateInZone(at: Date, timeZone: string): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone, year: "numeric", month: "2-digit", day: "2-digit" }).format(at);
}

/** The last `days` calendar days ending today, in the ad accounts' time zone. */
export function adsWindow(now: Date, days: number, timeZone: string): { since: string; until: string; dates: string[] } {
  const until = dateInZone(now, timeZone);
  const end = new Date(`${until}T12:00:00Z`);
  const dates: string[] = [];
  for (let back = days - 1; back >= 0; back -= 1) {
    dates.push(new Date(end.getTime() - back * 86_400_000).toISOString().slice(0, 10));
  }
  return { since: dates[0] ?? until, until, dates };
}

type MetaAction = { action_type?: string; value?: string | number };

/**
 * Sign-ups Meta recorded from the site tag. Meta returns the same event under
 * overlapping names; they are alternatives, so the first one present is used
 * and they are never added together.
 */
export function metaSignups(actions: MetaAction[] | null | undefined): number {
  if (!actions) return 0;
  for (const name of ["offsite_conversion.fb_pixel_complete_registration", "complete_registration", "omni_complete_registration"]) {
    const found = actions.find((a) => a.action_type === name);
    if (found) {
      const value = Number(found.value);
      return Number.isFinite(value) ? value : 0;
    }
  }
  return 0;
}

/** A ratio, or null when there is nothing to divide by (shown as a dash, never as 0). */
export function ratio(part: number, whole: number): number | null {
  return whole > 0 ? part / whole : null;
}

export type AdsTotals = { impressions: number; clicks: number; spend: number; signups: number };

export function sumCampaigns(rows: AdsCampaignRow[]): AdsTotals {
  return rows.reduce<AdsTotals>(
    (t, r) => ({
      impressions: t.impressions + r.impressions,
      clicks: t.clicks + r.clicks,
      spend: t.spend + r.spend,
      signups: t.signups + r.signups,
    }),
    { impressions: 0, clicks: 0, spend: 0, signups: 0 },
  );
}

/** One row per calendar day across both platforms; days nobody served stay at zero. */
export function mergeDaily(dates: string[], ...sources: AdsDailyRow[][]): AdsDailyRow[] {
  const byDate = new Map<string, AdsDailyRow>(dates.map((date) => [date, { date, impressions: 0, clicks: 0, spend: 0, signups: 0 }]));
  for (const rows of sources) {
    for (const row of rows) {
      const target = byDate.get(row.date);
      if (!target) continue;
      target.impressions += row.impressions;
      target.clicks += row.clicks;
      target.spend += row.spend;
      target.signups += row.signups;
    }
  }
  return dates.map((date) => byDate.get(date)!);
}

export function humanizeStatus(code: string): string {
  const text = code.toLowerCase().replace(/_/g, " ");
  return text.charAt(0).toUpperCase() + text.slice(1);
}
