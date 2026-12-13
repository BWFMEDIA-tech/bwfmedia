import { createServerFn } from "@tanstack/react-start";
import { setResponseHeader } from "@tanstack/react-start/server";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { PLAN_PERKS, subscriptionIsCurrent, type SubRow } from "@/lib/entitlements";
import { LABEL_PERMISSIONS, labelCan, profileMap, roleFor, type LabelRole } from "@/lib/labels.functions";

const adminRpc = async () => (await import("@/integrations/supabase/client.server")).supabaseAdmin as any;

export const CONTRACT_KINDS = [
  "recording", "distribution", "publishing", "management", "licensing", "other",
] as const;
export type ContractKind = (typeof CONTRACT_KINDS)[number];

export const CONTRACT_STATUSES = [
  "draft", "pending_signature", "active", "expired", "terminated",
] as const;
export type ContractStatus = (typeof CONTRACT_STATUSES)[number];

export const CONTRACT_STATUS_META: Record<ContractStatus, { label: string; className: string }> = {
  draft: { label: "Draft", className: "bg-white/10 text-white/60" },
  pending_signature: { label: "Pending signature", className: "bg-amber-500/15 text-amber-300" },
  active: { label: "Active", className: "bg-emerald-500/15 text-emerald-300" },
  expired: { label: "Expired", className: "bg-white/10 text-white/50" },
  terminated: { label: "Terminated", className: "bg-red-500/15 text-red-300" },
};

export type LabelPerson = { id: string; display_name: string | null; avatar_url: string | null };

export type LabelReleaseRow = {
  id: string;
  title: string;
  artist_name: string;
  artist_id: string | null;
  status: string;
  release_type: string;
  artwork_url: string | null;
  release_date: string | null;
  created_at: string;
  territories: string | null;
  upc: string | null;
  delivered_at: string | null;
  takedown_status: string | null;
  dsp_targets: string[] | null;
  streams: number;
};

export type LabelOverview = {
  role: LabelRole;
  label: {
    id: string; name: string; slug: string | null; bio: string | null;
    website: string | null; logo_url: string | null; owner_id: string;
  };
  kpis: {
    artists: number;
    newArtistsThisMonth: number;
    releases: number;
    newReleasesThisMonth: number;
    streams: number;
    allTimeStreams: number;
    streamsTrendPct: number | null;
    earningsCents: number;
    earningsTrendPct: number | null;
    pendingCents: number;
  };
  rosterPreview: Array<{
    id: string; artist_id: string; status: string;
    profile: LabelPerson | null; releases: number; streams: number;
  }>;
  series: Array<{ date: string; streams: number }>;
  releases: LabelReleaseRow[];
  earningsHistory: Array<{ month: string; total_cents: number; paid_cents: number; pending_cents: number }>;
  topArtists: Array<{ artist_id: string; profile: LabelPerson | null; streams: number }>;
  memberCount: number;
  pendingInvites: number;
  canViewReleases: boolean;
  canViewEarnings: boolean;
};

const labelIdInput = z.object({ labelId: z.string().uuid() });
const rangeInput = z.object({ labelId: z.string().uuid(), days: z.number().int().min(7).max(365).default(30) });

function monthStartIso() {
  const now = new Date();
  return new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1)).toISOString();
}

function trendPct(current: number, previous: number) {
  if (!previous) return null;
  return ((current - previous) / previous) * 100;
}

/**
 * Any caller who either holds a team seat or sits on the roster may pass; the
 * row-level policies decide which rows they actually receive.
 */
async function assertLabelAffiliated(context: any, labelId: string) {
  const role = await roleFor(context, labelId);
  if (role) return role;
  const { data } = await context.supabase
    .from("label_artists")
    .select("id")
    .eq("label_id", labelId)
    .eq("artist_id", context.userId)
    .maybeSingle();
  if (!data) throw new Error("You are not part of this label");
  return null;
}

async function requireSeat(context: any, labelId: string, action: Parameters<typeof labelCan>[1]) {
  const role = await roleFor(context, labelId);
  if (!labelCan(role, action)) throw new Error("You don't have permission to do that");
  return role as LabelRole;
}

// ---------------------------------------------------------------------------
// Shell context
// ---------------------------------------------------------------------------

export type LabelContext = {
  role: LabelRole | null;
  isRosterArtist: boolean;
  label: {
    id: string; name: string; slug: string | null; bio: string | null;
    website: string | null; logo_url: string | null; owner_id: string;
  };
  memberCount: number;
  pendingInvites: number;
  can: Record<keyof typeof LABEL_PERMISSIONS, boolean>;
  plan: { name: string; renewsAt: string | null } | null;
  ownerVerified: boolean;
};

export const getLabelContext = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => labelIdInput.parse(d))
  .handler(async ({ data, context }) => {
    const role = await roleFor(context, data.labelId);
    const { data: rosterRow } = await context.supabase
      .from("label_artists")
      .select("id")
      .eq("label_id", data.labelId)
      .eq("artist_id", context.userId)
      .maybeSingle();
    if (!role && !rosterRow) throw new Error("You are not part of this label");

    const [{ data: label, error: labelError }, membersRes, invitesRes, subsRes] = await Promise.all([
      context.supabase.from("labels").select("id, name, slug, bio, website, logo_url, owner_id").eq("id", data.labelId).maybeSingle(),
      context.supabase.from("label_members").select("id", { count: "exact", head: true }).eq("label_id", data.labelId),
      context.supabase.from("label_invites").select("id", { count: "exact", head: true }).eq("label_id", data.labelId).eq("status", "pending"),
      context.supabase.from("subscriptions").select("plan_type, price_id, status, current_period_end").eq("user_id", context.userId),
    ]);
    if (labelError) throw new Error(labelError.message);
    if (!label) throw new Error("Label not found");

    const can = Object.fromEntries(
      (Object.keys(LABEL_PERMISSIONS) as Array<keyof typeof LABEL_PERMISSIONS>).map((k) => [k, labelCan(role, k)]),
    ) as Record<keyof typeof LABEL_PERMISSIONS, boolean>;

    const labelSub = ((subsRes.data ?? []) as SubRow[]).find(
      (s) => (PLAN_PERKS[s.plan_type ?? s.price_id ?? ""] ?? []).includes("label_panel") && subscriptionIsCurrent(s),
    );
    const { data: ownerEntitled } = await (context.supabase as any)
      .rpc("has_entitlement", { _user_id: label.owner_id, _perk: "label_panel" });
    // Platform admins get the label side free; plan checks already pass for them.
    const { data: isAdmin } = await (context.supabase as any)
      .rpc("has_role", { _user_id: context.userId, _role: "admin" });

    return {
      role,
      isRosterArtist: !role && !!rosterRow,
      label,
      memberCount: membersRes.count ?? 0,
      pendingInvites: invitesRes.count ?? 0,
      can,
      plan: labelSub
        ? { name: "Label Plan", renewsAt: labelSub.current_period_end ?? null }
        : isAdmin ? { name: "Admin access · Free", renewsAt: null } : null,
      ownerVerified: !!ownerEntitled,
    } satisfies LabelContext;
  });

// ---------------------------------------------------------------------------
// Overview
// ---------------------------------------------------------------------------

export const getLabelOverview = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => rangeInput.parse(d))
  .handler(async ({ data, context }) => {
    const role = await roleFor(context, data.labelId);
    if (!role) throw new Error("You are not part of this label");

    const canViewReleases = labelCan(role, "viewReleases");
    const canViewEarnings = labelCan(role, "viewEarnings");

    const [{ data: label, error: labelError }, rosterRes, membersRes, invitesRes] = await Promise.all([
      context.supabase.from("labels").select("id, name, slug, bio, website, logo_url, owner_id").eq("id", data.labelId).maybeSingle(),
      context.supabase.from("label_artists").select("id, artist_id, status, created_at").eq("label_id", data.labelId).order("created_at"),
      context.supabase.from("label_members").select("id").eq("label_id", data.labelId),
      context.supabase.from("label_invites").select("id").eq("label_id", data.labelId).eq("status", "pending"),
    ]);
    if (labelError) throw new Error(labelError.message);
    if (!label) throw new Error("Label not found");

    const rosterRows = (rosterRes.data ?? []) as Array<{ id: string; artist_id: string; status: string; created_at: string }>;
    const activeIds = rosterRows.filter((r) => r.status === "active").map((r) => r.artist_id);
    const monthStart = monthStartIso();

    let releases: any[] = [];
    if (canViewReleases && activeIds.length) {
      const { data: rel } = await context.supabase
        .from("distribution_releases")
        .select("id, title, artist_name, status, release_type, artwork_url, release_date, created_at, user_id")
        .in("user_id", activeIds)
        .order("created_at", { ascending: false })
        .limit(200);
      releases = rel ?? [];
    }

    let stats: any = null;
    if (canViewReleases || canViewEarnings) {
      const { data: statsRow, error: statsError } = await context.supabase.rpc("get_label_stream_stats", {
        _label_id: data.labelId,
        _days: data.days,
      });
      if (statsError) throw new Error(statsError.message);
      stats = statsRow ?? {};
    }

    let history: Array<{ month: string; total_cents: number; paid_cents: number; pending_cents: number; streams: number }> = [];
    let allTimeStreams = 0;
    if (canViewEarnings) {
      const { data: historyRow, error: historyError } = await context.supabase.rpc("get_label_royalty_history", { _label_id: data.labelId });
      if (historyError) throw new Error(historyError.message);
      history = (historyRow ?? []) as any;
      allTimeStreams = history.reduce((sum, m) => sum + Number(m.streams ?? 0), 0);
    }

    const streamByArtist = new Map<string, number>(
      ((stats?.artists ?? []) as Array<{ artist_id: string; streams: number }>).map((a) => [a.artist_id, Number(a.streams)]),
    );
    const streamByRelease = new Map<string, number>(
      ((stats?.releases ?? []) as Array<{ releaseId: string; streams: number }>).map((r) => [r.releaseId, Number(r.streams)]),
    );
    const releaseCountByArtist = new Map<string, number>();
    for (const r of releases) {
      const owner = (r as any).user_id as string;
      releaseCountByArtist.set(owner, (releaseCountByArtist.get(owner) ?? 0) + 1);
    }

    const people = await profileMap(context, [
      ...rosterRows.map((r) => r.artist_id),
      ...((stats?.artists ?? []) as Array<{ artist_id: string }>).map((a) => a.artist_id),
    ]);

    const earningsTotal = history.reduce((sum, m) => sum + Number(m.total_cents), 0);
    const pendingTotal = history.reduce((sum, m) => sum + Number(m.pending_cents), 0);
    const last = history[history.length - 1];
    const prior = history[history.length - 2];

    return {
      role,
      label,
      kpis: {
        artists: activeIds.length,
        newArtistsThisMonth: rosterRows.filter((r) => r.status === "active" && r.created_at >= monthStart).length,
        releases: releases.length,
        newReleasesThisMonth: releases.filter((r) => (r as any).created_at >= monthStart).length,
        streams: Number(stats?.totalStreams ?? 0),
        allTimeStreams,
        streamsTrendPct: trendPct(Number(stats?.totalStreams ?? 0), Number(stats?.previousStreams ?? 0)),
        earningsCents: earningsTotal,
        earningsTrendPct: last && prior ? trendPct(Number(last.total_cents), Number(prior.total_cents)) : null,
        pendingCents: pendingTotal,
      },
      rosterPreview: rosterRows
        .filter((r) => labelCan(role, "manageRoster") || r.status === "active")
        .slice(0, 5)
        .map((r) => ({
          id: r.id,
          artist_id: r.artist_id,
          status: r.status,
          profile: people.get(r.artist_id) ?? null,
          releases: releaseCountByArtist.get(r.artist_id) ?? 0,
          streams: streamByArtist.get(r.artist_id) ?? 0,
        })),
      series: ((stats?.series ?? []) as Array<{ date: string; streams: number }>).map((s) => ({
        date: s.date,
        streams: Number(s.streams),
      })),
      releases: releases.slice(0, 8).map((r) => ({
        id: r.id,
        title: r.title,
        artist_name: r.artist_name,
        artist_id: (r as any).user_id ?? null,
        status: r.status,
        release_type: r.release_type,
        artwork_url: r.artwork_url,
        release_date: r.release_date,
        created_at: r.created_at,
        territories: null,
        upc: null,
        delivered_at: null,
        takedown_status: null,
        dsp_targets: null,
        streams: streamByRelease.get(r.id) ?? 0,
      })),
      earningsHistory: history,
      topArtists: ((stats?.artists ?? []) as Array<{ artist_id: string; streams: number }>)
        .slice(0, 5)
        .map((a) => ({ artist_id: a.artist_id, profile: people.get(a.artist_id) ?? null, streams: Number(a.streams) })),
      memberCount: membersRes.count ?? 0,
      pendingInvites: invitesRes.count ?? 0,
      canViewReleases,
      canViewEarnings,
    } satisfies LabelOverview;
  });

// ---------------------------------------------------------------------------
// Roster
// ---------------------------------------------------------------------------

export type LabelRosterRow = {
  id: string;
  artist_id: string;
  status: string;
  created_at: string;
  profile: LabelPerson | null;
  releases: number;
  streams: number;
  listeners: number;
  earningsCents: number;
};

export const getLabelRoster = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => rangeInput.parse(d))
  .handler(async ({ data, context }) => {
    const role = await requireSeat(context, data.labelId, "manageRoster");
    const { data: rosterRows, error } = await context.supabase
      .from("label_artists")
      .select("id, artist_id, status, created_at")
      .eq("label_id", data.labelId)
      .order("created_at", { ascending: false });
    if (error) throw new Error(error.message);

    const rows = (rosterRows ?? []) as Array<{ id: string; artist_id: string; status: string; created_at: string }>;
    const ids = rows.map((r) => r.artist_id);

    const [people, statsRes, royaltyRes] = await Promise.all([
      profileMap(context, ids),
      context.supabase.rpc("get_label_stream_stats", { _label_id: data.labelId, _days: data.days }),
      labelCan(role, "viewEarnings")
        ? context.supabase.rpc("get_label_royalty_by_artist", { _label_id: data.labelId })
        : Promise.resolve({ data: [] as any[], error: null }),
    ]);
    if (statsRes.error) throw new Error(statsRes.error.message);
    if (royaltyRes.error) throw new Error(royaltyRes.error.message);

    const streamByArtist = new Map<string, { streams: number; listeners: number }>(
      (((statsRes.data as any)?.artists ?? []) as Array<{ artist_id: string; streams: number; listeners: number }>)
        .map((a) => [a.artist_id, { streams: Number(a.streams), listeners: Number(a.listeners) }]),
    );
    const earningsByArtist = new Map<string, number>(
      ((royaltyRes.data ?? []) as Array<{ artist_id: string; total_cents: number }>)
        .map((r) => [r.artist_id, Number(r.total_cents)]),
    );

    const releaseCounts = new Map<string, number>();
    if (ids.length) {
      const { data: rel } = await context.supabase
        .from("distribution_releases")
        .select("user_id")
        .in("user_id", ids);
      for (const r of rel ?? []) {
        const owner = (r as any).user_id as string;
        releaseCounts.set(owner, (releaseCounts.get(owner) ?? 0) + 1);
      }
    }

    return rows.map((r) => ({
      id: r.id,
      artist_id: r.artist_id,
      status: r.status,
      created_at: r.created_at,
      profile: people.get(r.artist_id) ?? null,
      releases: releaseCounts.get(r.artist_id) ?? 0,
      streams: streamByArtist.get(r.artist_id)?.streams ?? 0,
      listeners: streamByArtist.get(r.artist_id)?.listeners ?? 0,
      earningsCents: earningsByArtist.get(r.artist_id) ?? 0,
    })) satisfies LabelRosterRow[];
  });

// ---------------------------------------------------------------------------
// Releases & distribution
// ---------------------------------------------------------------------------

export const getLabelReleases = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => rangeInput.parse(d))
  .handler(async ({ data, context }) => {
    await requireSeat(context, data.labelId, "viewReleases");
    const { data: rosterRows } = await context.supabase
      .from("label_artists")
      .select("artist_id")
      .eq("label_id", data.labelId)
      .eq("status", "active");
    const ids = (rosterRows ?? []).map((r: any) => r.artist_id);
    if (!ids.length) return [] as LabelReleaseRow[];

    const [{ data: rel }, statsRes] = await Promise.all([
      context.supabase
        .from("distribution_releases")
        .select("id, title, artist_name, status, release_type, artwork_url, release_date, created_at, user_id, territories, upc, delivered_at, takedown_status, dsp_targets")
        .in("user_id", ids)
        .order("created_at", { ascending: false })
        .limit(200),
      context.supabase.rpc("get_label_stream_stats", { _label_id: data.labelId, _days: data.days }),
    ]);
    if (statsRes.error) throw new Error(statsRes.error.message);

    const streamByRelease = new Map<string, number>(
      (((statsRes.data as any)?.releases ?? []) as Array<{ releaseId: string; streams: number }>)
        .map((r) => [r.releaseId, Number(r.streams)]),
    );

    return (rel ?? []).map((r) => ({
      id: r.id,
      title: r.title,
      artist_name: r.artist_name,
      artist_id: (r as any).user_id ?? null,
      status: r.status,
      release_type: r.release_type,
      artwork_url: r.artwork_url,
      release_date: r.release_date,
      created_at: r.created_at,
      territories: (r as any).territories ?? null,
      upc: (r as any).upc ?? null,
      delivered_at: (r as any).delivered_at ?? null,
      takedown_status: (r as any).takedown_status ?? null,
      dsp_targets: (r as any).dsp_targets ?? null,
      streams: streamByRelease.get(r.id) ?? 0,
    })) satisfies LabelReleaseRow[];
  });

// ---------------------------------------------------------------------------
// Royalties
// ---------------------------------------------------------------------------

export const getLabelRoyalties = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => labelIdInput.parse(d))
  .handler(async ({ data, context }) => {
    await requireSeat(context, data.labelId, "viewEarnings");
    const [historyRes, byArtistRes] = await Promise.all([
      context.supabase.rpc("get_label_royalty_history", { _label_id: data.labelId }),
      context.supabase.rpc("get_label_royalty_by_artist", { _label_id: data.labelId }),
    ]);
    if (historyRes.error) throw new Error(historyRes.error.message);
    if (byArtistRes.error) throw new Error(byArtistRes.error.message);

    const history = (historyRes.data ?? []) as Array<{
      month: string; total_cents: number; paid_cents: number; pending_cents: number; streams: number;
    }>;
    const byArtist = (byArtistRes.data ?? []) as Array<{
      artist_id: string; total_cents: number; paid_cents: number; pending_cents: number; total_streams: number; months: number;
    }>;
    const people = await profileMap(context, byArtist.map((a) => a.artist_id));

    return {
      history: history.map((h) => ({
        month: h.month,
        total_cents: Number(h.total_cents),
        paid_cents: Number(h.paid_cents),
        pending_cents: Number(h.pending_cents),
        streams: Number(h.streams),
      })),
      artists: byArtist.map((a) => ({
        artist_id: a.artist_id,
        profile: people.get(a.artist_id) ?? null,
        total_cents: Number(a.total_cents),
        paid_cents: Number(a.paid_cents),
        pending_cents: Number(a.pending_cents),
        total_streams: Number(a.total_streams),
        months: Number(a.months),
      })),
      totals: history.reduce(
        (acc, h) => ({
          total_cents: acc.total_cents + Number(h.total_cents),
          paid_cents: acc.paid_cents + Number(h.paid_cents),
          pending_cents: acc.pending_cents + Number(h.pending_cents),
          streams: acc.streams + Number(h.streams),
        }),
        { total_cents: 0, paid_cents: 0, pending_cents: 0, streams: 0 },
      ),
    };
  });

// ---------------------------------------------------------------------------
// Analytics
// ---------------------------------------------------------------------------

export type LabelAnalytics = {
  days: number;
  bucket: string;
  totalStreams: number;
  previousStreams: number;
  uniqueListeners: number;
  fullListens: number;
  series: Array<{ date: string; streams: number }>;
  artists: Array<{ artist_id: string; profile: LabelPerson | null; streams: number; listeners: number }>;
  tracks: Array<{ id: string; title: string; coverUrl: string | null; artistId: string | null; streams: number; fullListens: number }>;
  releases: Array<{ releaseId: string; streams: number }>;
};

export const getLabelAnalytics = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => rangeInput.parse(d))
  .handler(async ({ data, context }) => {
    const role = await roleFor(context, data.labelId);
    if (!labelCan(role, "viewReleases") && !labelCan(role, "viewEarnings")) {
      throw new Error("Your role does not include analytics access");
    }
    const { data: stats, error } = await context.supabase.rpc("get_label_stream_stats", {
      _label_id: data.labelId,
      _days: data.days,
    });
    if (error) throw new Error(error.message);
    const s = (stats ?? {}) as any;
    const people = await profileMap(
      context,
      ((s.artists ?? []) as Array<{ artist_id: string }>).map((a) => a.artist_id),
    );

    return {
      days: Number(s.days ?? data.days),
      bucket: String(s.bucket ?? "day"),
      totalStreams: Number(s.totalStreams ?? 0),
      previousStreams: Number(s.previousStreams ?? 0),
      uniqueListeners: Number(s.uniqueListeners ?? 0),
      fullListens: Number(s.fullListens ?? 0),
      series: ((s.series ?? []) as Array<{ date: string; streams: number }>).map((p) => ({
        date: p.date,
        streams: Number(p.streams),
      })),
      artists: ((s.artists ?? []) as Array<{ artist_id: string; streams: number; listeners: number }>).map((a) => ({
        artist_id: a.artist_id,
        profile: people.get(a.artist_id) ?? null,
        streams: Number(a.streams),
        listeners: Number(a.listeners),
      })),
      tracks: ((s.tracks ?? []) as Array<{ id: string; title: string; coverUrl: string | null; artistId: string | null; streams: number; fullListens: number }>).map((t) => ({
        id: t.id,
        title: t.title,
        coverUrl: t.coverUrl,
        artistId: t.artistId,
        streams: Number(t.streams),
        fullListens: Number(t.fullListens),
      })),
      releases: ((s.releases ?? []) as Array<{ releaseId: string; streams: number }>).map((r) => ({
        releaseId: r.releaseId,
        streams: Number(r.streams),
      })),
    } satisfies LabelAnalytics;
  });

// ---------------------------------------------------------------------------
// Contracts
// ---------------------------------------------------------------------------

export type LabelContract = {
  id: string;
  label_id: string;
  artist_id: string | null;
  title: string;
  kind: ContractKind;
  status: ContractStatus;
  file_path: string | null;
  file_name: string | null;
  file_size: number | null;
  label_signed_at: string | null;
  artist_signed_at: string | null;
  effective_date: string | null;
  expiry_date: string | null;
  renewal_date: string | null;
  notes: string | null;
  created_at: string;
  created_by: string;
  artist: LabelPerson | null;
};

const contractSelect = `
  id, label_id, artist_id, title, kind, status, file_path, file_name, file_size,
  label_signed_at, artist_signed_at, effective_date, expiry_date, renewal_date,
  notes, created_at, created_by
`;

export const listLabelContracts = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => labelIdInput.parse(d))
  .handler(async ({ data, context }) => {
    await assertLabelAffiliated(context, data.labelId);
    const { data: rows, error } = await context.supabase
      .from("label_contracts")
      .select(contractSelect)
      .eq("label_id", data.labelId)
      .order("created_at", { ascending: false });
    if (error) throw new Error(error.message);

    const list = (rows ?? []) as any[];
    const people = await profileMap(context, list.map((r) => r.artist_id).filter(Boolean));
    return list.map((r) => ({
      ...r,
      artist: r.artist_id ? people.get(r.artist_id) ?? null : null,
    })) as LabelContract[];
  });

export const createLabelContract = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) =>
    z
      .object({
        labelId: z.string().uuid(),
        title: z.string().trim().min(1).max(200),
        kind: z.enum(CONTRACT_KINDS).default("recording"),
        artistId: z.string().uuid().nullable().optional(),
        effectiveDate: z.string().max(40).nullable().optional(),
        expiryDate: z.string().max(40).nullable().optional(),
        renewalDate: z.string().max(40).nullable().optional(),
        notes: z.string().max(4000).nullable().optional(),
      })
      .parse(d),
  )
  .handler(async ({ data, context }) => {
    await requireSeat(context, data.labelId, "editLabel");
    if (data.artistId) {
      const { data: seat } = await context.supabase
        .from("label_artists")
        .select("id")
        .eq("label_id", data.labelId)
        .eq("artist_id", data.artistId)
        .maybeSingle();
      if (!seat) throw new Error("That artist is not on your roster");
    }
    const { data: row, error } = await context.supabase
      .from("label_contracts")
      .insert({
        label_id: data.labelId,
        artist_id: data.artistId ?? null,
        title: data.title,
        kind: data.kind,
        effective_date: data.effectiveDate || null,
        expiry_date: data.expiryDate || null,
        renewal_date: data.renewalDate || null,
        notes: data.notes || null,
        created_by: context.userId,
      })
      .select("id")
      .single();
    if (error) throw new Error(error.message);
    return { id: row.id as string };
  });

export const attachLabelContractFile = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) =>
    z
      .object({
        id: z.string().uuid(),
        path: z.string().min(4).max(500),
        fileName: z.string().min(1).max(200),
        fileSize: z.number().int().min(0).max(26_214_400),
      })
      .parse(d),
  )
  .handler(async ({ data, context }) => {
    const { data: row } = await context.supabase
      .from("label_contracts")
      .select("label_id")
      .eq("id", data.id)
      .maybeSingle();
    if (!row) throw new Error("Contract not found");
    await requireSeat(context, row.label_id, "editLabel");
    if (!data.path.startsWith(`${row.label_id}/`)) throw new Error("Contract files must live inside the label folder");
    const { error } = await context.supabase
      .from("label_contracts")
      .update({ file_path: data.path, file_name: data.fileName, file_size: data.fileSize, updated_at: new Date().toISOString() })
      .eq("id", data.id);
    if (error) throw new Error(error.message);
    return { ok: true };
  });

export const updateLabelContract = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) =>
    z
      .object({
        id: z.string().uuid(),
        title: z.string().trim().min(1).max(200).optional(),
        kind: z.enum(CONTRACT_KINDS).optional(),
        status: z.enum(CONTRACT_STATUSES).optional(),
        artistId: z.string().uuid().nullable().optional(),
        effectiveDate: z.string().max(40).nullable().optional(),
        expiryDate: z.string().max(40).nullable().optional(),
        renewalDate: z.string().max(40).nullable().optional(),
        notes: z.string().max(4000).nullable().optional(),
      })
      .parse(d),
  )
  .handler(async ({ data, context }) => {
    const { data: row } = await context.supabase
      .from("label_contracts")
      .select("label_id")
      .eq("id", data.id)
      .maybeSingle();
    if (!row) throw new Error("Contract not found");
    await requireSeat(context, row.label_id, "editLabel");

    const patch: {
      updated_at: string;
      title?: string;
      kind?: ContractKind;
      status?: ContractStatus;
      artist_id?: string | null;
      effective_date?: string | null;
      expiry_date?: string | null;
      renewal_date?: string | null;
      notes?: string | null;
    } = { updated_at: new Date().toISOString() };
    if (data.title !== undefined) patch.title = data.title;
    if (data.kind !== undefined) patch.kind = data.kind;
    if (data.status !== undefined) patch.status = data.status;
    if (data.artistId !== undefined) patch.artist_id = data.artistId;
    if (data.effectiveDate !== undefined) patch.effective_date = data.effectiveDate || null;
    if (data.expiryDate !== undefined) patch.expiry_date = data.expiryDate || null;
    if (data.renewalDate !== undefined) patch.renewal_date = data.renewalDate || null;
    if (data.notes !== undefined) patch.notes = data.notes || null;

    const { error } = await context.supabase.from("label_contracts").update(patch).eq("id", data.id);
    if (error) throw new Error(error.message);
    return { ok: true };
  });

/** Each side confirms only its own signature; the database enforces the rest. */
export const signLabelContract = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) =>
    z.object({ id: z.string().uuid(), side: z.enum(["label", "artist"]) }).parse(d),
  )
  .handler(async ({ data, context }) => {
    const { data: row } = await context.supabase
      .from("label_contracts")
      .select("label_id, artist_id")
      .eq("id", data.id)
      .maybeSingle();
    if (!row) throw new Error("Contract not found");

    const stamp = new Date().toISOString();
    if (data.side === "artist") {
      if (row.artist_id !== context.userId) throw new Error("Only the named artist can confirm their own signature");
      const { error } = await context.supabase
        .from("label_contracts")
        .update({ artist_signed_at: stamp, status: "pending_signature", updated_at: stamp })
        .eq("id", data.id)
        .eq("artist_id", context.userId);
      if (error) throw new Error(error.message);
      return { ok: true };
    }

    await requireSeat(context, row.label_id, "editLabel");
    const { error } = await context.supabase
      .from("label_contracts")
      .update({ label_signed_at: stamp, updated_at: stamp })
      .eq("id", data.id);
    if (error) throw new Error(error.message);
    return { ok: true };
  });

export const deleteLabelContract = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => z.object({ id: z.string().uuid() }).parse(d))
  .handler(async ({ data, context }) => {
    const { data: row } = await context.supabase
      .from("label_contracts")
      .select("label_id, file_path")
      .eq("id", data.id)
      .maybeSingle();
    if (!row) throw new Error("Contract not found");
    await requireSeat(context, row.label_id, "editLabel");
    const { error } = await context.supabase.from("label_contracts").delete().eq("id", data.id);
    if (error) throw new Error(error.message);
    if (row.file_path) {
      await (await adminRpc()).storage.from("label-contracts").remove([row.file_path]);
    }
    return { ok: true };
  });

/** The link is opened the moment it is issued, so it only needs to outlive that one navigation. */
const CONTRACT_LINK_SECONDS = 60;

/** Short-lived private link; access is checked before the file is signed. */
export const getLabelContractFileUrl = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => z.object({ id: z.string().uuid() }).parse(d))
  .handler(async ({ data, context }) => {
    setResponseHeader("Cache-Control", "private, no-store");
    const { data: row } = await context.supabase
      .from("label_contracts")
      .select("label_id, artist_id, file_path, file_name")
      .eq("id", data.id)
      .maybeSingle();
    if (!row?.file_path) throw new Error("No file attached");

    const isParty = row.artist_id && row.artist_id === context.userId;
    if (!isParty) {
      const role = await roleFor(context, row.label_id);
      if (!labelCan(role, "manageRoster")) throw new Error("You don't have permission to open this contract");
    }
    const { data: signed, error } = await (await adminRpc()).storage
      .from("label-contracts")
      .createSignedUrl(row.file_path, CONTRACT_LINK_SECONDS);
    if (error || !signed?.signedUrl) throw new Error("Could not open this contract");
    return { url: signed.signedUrl };
  });
