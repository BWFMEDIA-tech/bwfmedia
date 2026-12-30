import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireAdmin } from "@/lib/admin-guard";
import {
  adsWindow, humanizeStatus, metaSignups,
  type AdsCampaignRow, type AdsDailyRow, type AdsDashboardData, type AdsProviderResult, type AdsWindowDays,
} from "@/lib/ads-dashboard";

const GATEWAY_URL = "https://connector-gateway.lovable.dev";
const GOOGLE_VERSION = "v25";
const META_VERSION = "v26.0";
/** The Meta ad account saved for this project (Tunevio Music). */
const META_ACCOUNT_ID = "2106503816716730";
/** Both ad accounts report in this time zone. */
const ADS_TIME_ZONE = "America/Chicago";
/** Meta asks that identical reports are reused for 15 minutes. */
const CACHE_MS = 15 * 60 * 1000;

const cache = new Map<number, { at: number; data: AdsDashboardData }>();

const input = z.object({ days: z.union([z.literal(7), z.literal(14), z.literal(30)]) });

const failed = (error: string): AdsProviderResult => ({ ok: false, error, currency: null, campaigns: [], daily: [] });
const num = (value: unknown): number => { const n = Number(value); return Number.isFinite(n) ? n : 0; };

const GOOGLE_NOTICES: Record<string, string> = {
  BIDDING_STRATEGY_LEARNING: "Bidding is learning",
  MOST_ADS_UNDER_REVIEW: "Ads under review",
  CAMPAIGN_PAUSED: "Paused",
  BUDGET_CONSTRAINED: "Limited by budget",
  HAS_ADS_DISAPPROVED: "An ad was rejected",
  MOST_ADS_DISAPPROVED: "Ads rejected",
};
const GOOGLE_STATUS: Record<string, string> = {
  ELIGIBLE: "Running", PAUSED: "Paused", PENDING: "Pending", LEARNING: "Learning",
  LIMITED: "Limited", NOT_ELIGIBLE: "Not able to run", MISCONFIGURED: "Needs setup", ENDED: "Ended",
};
const META_STATUS: Record<string, string> = {
  ACTIVE: "On", PAUSED: "Paused", IN_PROCESS: "Processing", WITH_ISSUES: "Has issues",
  CAMPAIGN_PAUSED: "Paused", ADSET_PAUSED: "Paused",
};

async function readGoogle(since: string, until: string, lovableKey: string): Promise<AdsProviderResult> {
  const key = process.env["GOOGLE_ADS_API_KEY"];
  const customerId = process.env["GOOGLE_ADS_CUSTOMER_ID"];
  if (!key || !customerId) return failed("Google Ads is not connected to this project.");
  const search = async (query: string): Promise<any[]> => {
    const rows: any[] = [];
    let pageToken: string | undefined;
    for (let page = 0; page < 5; page += 1) {
      const response = await fetch(`${GATEWAY_URL}/google_ads/${GOOGLE_VERSION}/customers/${encodeURIComponent(customerId)}/googleAds:search`, {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${lovableKey}`, "X-Connection-Api-Key": key },
        body: JSON.stringify({ query, ...(pageToken ? { pageToken } : {}) }),
      });
      if (!response.ok) {
        const body = await response.text();
        console.error(`Google Ads report failed [${response.status}]: ${body}`);
        throw new Error(`Google Ads could not be read (${response.status}).`);
      }
      const json = (await response.json()) as { results?: any[]; nextPageToken?: string };
      rows.push(...(json.results ?? []));
      pageToken = json.nextPageToken;
      if (!pageToken) break;
    }
    return rows;
  };
  try {
    const [inventory, daily, billing] = await Promise.all([
      search("SELECT campaign.id, campaign.name, campaign.status, campaign.primary_status, campaign.primary_status_reasons, campaign_budget.amount_micros, customer.currency_code FROM campaign WHERE campaign.status != 'REMOVED'"),
      search(`SELECT campaign.id, segments.date, metrics.impressions, metrics.clicks, metrics.cost_micros, metrics.conversions FROM campaign WHERE campaign.status != 'REMOVED' AND segments.date BETWEEN '${since}' AND '${until}'`),
      search("SELECT billing_setup.status FROM billing_setup").catch(() => null),
    ]);
    // Billing is reported only when that read worked; otherwise it stays unknown.
    const billingMissing = billing !== null && !billing.some((row) => row.billingSetup?.status === "APPROVED");
    const campaigns = new Map<string, AdsCampaignRow>();
    let currency: string | null = null;
    for (const row of inventory) {
      currency = row.customer?.currencyCode ?? currency;
      const id = String(row.campaign?.id ?? "");
      const reasons: string[] = row.campaign?.primaryStatusReasons ?? [];
      const notices = reasons.filter((r) => r !== "CAMPAIGN_PAUSED").map((r) => GOOGLE_NOTICES[r] ?? humanizeStatus(r));
      if (billingMissing) notices.unshift("Payment method needed");
      const primary = String(row.campaign?.primaryStatus ?? row.campaign?.status ?? "UNKNOWN");
      campaigns.set(id, {
        provider: "google", id, name: String(row.campaign?.name ?? "Campaign"),
        status: GOOGLE_STATUS[primary] ?? humanizeStatus(primary), notices,
        dailyBudget: row.campaignBudget?.amountMicros ? num(row.campaignBudget.amountMicros) / 1_000_000 : null,
        impressions: 0, clicks: 0, spend: 0, signups: 0,
      });
    }
    const byDate = new Map<string, AdsDailyRow>();
    for (const row of daily) {
      const date = String(row.segments?.date ?? "");
      const part = {
        impressions: num(row.metrics?.impressions), clicks: num(row.metrics?.clicks),
        spend: num(row.metrics?.costMicros) / 1_000_000, signups: num(row.metrics?.conversions),
      };
      const campaign = campaigns.get(String(row.campaign?.id ?? ""));
      const day = byDate.get(date) ?? { date, impressions: 0, clicks: 0, spend: 0, signups: 0 };
      for (const target of campaign ? [campaign, day] : [day]) {
        target.impressions += part.impressions; target.clicks += part.clicks;
        target.spend += part.spend; target.signups += part.signups;
      }
      byDate.set(date, day);
    }
    return { ok: true, error: null, currency, campaigns: [...campaigns.values()], daily: [...byDate.values()] };
  } catch (error) {
    return failed(error instanceof Error ? error.message : "Google Ads could not be read.");
  }
}

async function readMeta(since: string, until: string, lovableKey: string): Promise<AdsProviderResult> {
  const key = process.env["META_ADS_API_KEY"];
  if (!key) return failed("Meta ads is not connected to this project.");
  const get = async (path: string, params: Record<string, string>): Promise<any[]> => {
    const rows: any[] = [];
    let after: string | undefined;
    for (let page = 0; page < 5; page += 1) {
      const query = new URLSearchParams({ ...params, limit: "200", ...(after ? { after } : {}) });
      const response = await fetch(`${GATEWAY_URL}/meta_ads/${META_VERSION}/${path}?${query}`, {
        headers: { Authorization: `Bearer ${lovableKey}`, "X-Connection-Api-Key": key },
      });
      if (!response.ok) {
        const body = await response.text();
        console.error(`Meta ads report failed [${response.status}]: ${body}`);
        throw new Error(response.status === 429 ? "Meta is limiting requests right now. Try again in 15 minutes." : `Meta ads could not be read (${response.status}).`);
      }
      const json = (await response.json()) as { data?: any[]; paging?: { cursors?: { after?: string }; next?: string } };
      rows.push(...(json.data ?? []));
      after = json.paging?.next ? json.paging.cursors?.after : undefined;
      if (!after) break;
    }
    return rows;
  };
  try {
    const account = `act_${META_ACCOUNT_ID}`;
    const accountResponse = await fetch(`${GATEWAY_URL}/meta_ads/${META_VERSION}/${account}?fields=currency`, {
      headers: { Authorization: `Bearer ${lovableKey}`, "X-Connection-Api-Key": key },
    });
    if (!accountResponse.ok) {
      console.error(`Meta ads account read failed [${accountResponse.status}]: ${await accountResponse.text()}`);
      throw new Error(`Meta ads could not be read (${accountResponse.status}).`);
    }
    const currency = String(((await accountResponse.json()) as { currency?: string }).currency ?? "");
    const [inventory, ads, insights] = await Promise.all([
      get(`${account}/campaigns`, { fields: "id,name,effective_status,daily_budget", filtering: JSON.stringify([{ field: "effective_status", operator: "NOT_IN", value: ["ARCHIVED", "DELETED"] }]) }),
      get(`${account}/ads`, { fields: "campaign_id,effective_status" }),
      get(`${account}/insights`, {
        level: "campaign", time_increment: "1", time_range: JSON.stringify({ since, until }),
        fields: "campaign_id,impressions,inline_link_clicks,spend,actions",
      }),
    ]);
    const campaigns = new Map<string, AdsCampaignRow>();
    for (const row of inventory) {
      const id = String(row.id);
      const adStates = ads.filter((ad) => String(ad.campaign_id) === id).map((ad) => String(ad.effective_status));
      const notices: string[] = [];
      if (adStates.includes("PENDING_REVIEW") || adStates.includes("IN_PROCESS")) notices.push("Ad in review");
      if (adStates.includes("DISAPPROVED")) notices.push("An ad was rejected");
      if (adStates.includes("WITH_ISSUES")) notices.push("An ad has issues");
      const state = String(row.effective_status ?? "UNKNOWN");
      campaigns.set(id, {
        provider: "meta", id, name: String(row.name ?? "Campaign"),
        status: META_STATUS[state] ?? humanizeStatus(state), notices,
        // Meta reports budgets in the currency's smallest unit.
        dailyBudget: row.daily_budget ? num(row.daily_budget) / 100 : null,
        impressions: 0, clicks: 0, spend: 0, signups: 0,
      });
    }
    const byDate = new Map<string, AdsDailyRow>();
    for (const row of insights) {
      const date = String(row.date_start ?? "");
      const part = { impressions: num(row.impressions), clicks: num(row.inline_link_clicks), spend: num(row.spend), signups: metaSignups(row.actions) };
      const campaign = campaigns.get(String(row.campaign_id ?? ""));
      const day = byDate.get(date) ?? { date, impressions: 0, clicks: 0, spend: 0, signups: 0 };
      for (const target of campaign ? [campaign, day] : [day]) {
        target.impressions += part.impressions; target.clicks += part.clicks;
        target.spend += part.spend; target.signups += part.signups;
      }
      byDate.set(date, day);
    }
    return { ok: true, error: null, currency: currency || null, campaigns: [...campaigns.values()], daily: [...byDate.values()] };
  } catch (error) {
    return failed(error instanceof Error ? error.message : "Meta ads could not be read.");
  }
}

/** Ad results for the admin dashboard. Admin-only; ad credentials never leave the server. */
export const getAdsDashboard = createServerFn({ method: "POST" })
  .middleware([requireAdmin])
  .inputValidator((data: unknown) => input.parse(data))
  .handler(async ({ data }): Promise<AdsDashboardData> => {
    const days = data.days as AdsWindowDays;
    const hit = cache.get(days);
    if (hit && Date.now() - hit.at < CACHE_MS) return hit.data;
    const lovableKey = process.env["LOVABLE_API_KEY"];
    const { since, until } = adsWindow(new Date(), days, ADS_TIME_ZONE);
    const [google, meta] = lovableKey
      ? await Promise.all([readGoogle(since, until, lovableKey), readMeta(since, until, lovableKey)])
      : [failed("Ad reporting is not configured."), failed("Ad reporting is not configured.")];
    const result: AdsDashboardData = { window: { since, until, days }, timezone: ADS_TIME_ZONE, fetchedAt: new Date().toISOString(), google, meta };
    // Failed reads are not kept, so the next visit tries again.
    if (google.ok && meta.ok) cache.set(days, { at: Date.now(), data: result });
    return result;
  });
