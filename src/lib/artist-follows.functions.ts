import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { createClient } from "@supabase/supabase-js";
import type { Database } from "@/integrations/supabase/types";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

function publicClient() {
  const key = process.env.SUPABASE_PUBLISHABLE_KEY!;
  return createClient<Database>(process.env.SUPABASE_URL!, key, {
    auth: { storage: undefined, persistSession: false, autoRefreshToken: false },
    global: key.startsWith("sb_")
      ? {
          fetch: (input, init) => {
            const headers = new Headers(init?.headers);
            if (headers.get("Authorization") === `Bearer ${key}`) headers.delete("Authorization");
            headers.set("apikey", key);
            return fetch(input, { ...init, headers });
          },
        }
      : undefined,
  });
}


export const getArtistFollowStats = createServerFn({ method: "GET" })
  .inputValidator((d) => z.object({ artistId: z.string().uuid() }).parse(d))
  .handler(async ({ data }) => {
    const sb = publicClient();
    const { data: count, error } = await sb.rpc("get_artist_follower_count", { _artist_id: data.artistId });
    if (error) throw error;
    const { data: followingCount } = await sb.rpc("get_artist_following_count", { _user_id: data.artistId });
    return { count: count ?? 0, followingCount: followingCount ?? 0 };
  });

export const listArtistFollowers = createServerFn({ method: "GET" })
  .inputValidator((d) =>
    z
      .object({
        artistId: z.string().uuid(),
        page: z.number().int().min(1).max(10_000).default(1),
        pageSize: z.number().int().min(1).max(50).default(20),
      })
      .parse(d),
  )
  .handler(async ({ data }) => {
    const sb = publicClient();
    const from = (data.page - 1) * data.pageSize;
    const to = from + data.pageSize - 1;

    const { data: rows, count, error } = await sb
      .from("artist_follows")
      .select("follower_id, created_at", { count: "exact" })
      .eq("artist_id", data.artistId)
      .order("created_at", { ascending: false })
      .range(from, to);
    if (error) throw error;

    const ids = (rows ?? []).map((r) => r.follower_id as string);
    let profilesById = new Map<string, { id: string; display_name: string | null; avatar_url: string | null }>();
    if (ids.length > 0) {
      const { data: profs } = await sb
        .from("public_profiles")
        .select("id, display_name, avatar_url")
        .in("id", ids);
      profilesById = new Map(
        (profs ?? [])
          .filter((p): p is { id: string; display_name: string | null; avatar_url: string | null } => !!p.id)
          .map((p) => [p.id, { id: p.id, display_name: p.display_name, avatar_url: p.avatar_url }]),
      );
    }

    const followers = (rows ?? []).map((r) => {
      const p = profilesById.get(r.follower_id as string);
      return {
        id: r.follower_id as string,
        followedAt: r.created_at as string,
        displayName: p?.display_name ?? null,
        avatarUrl: p?.avatar_url ?? null,
      };
    });

    const total = count ?? 0;
    return {
      followers,
      total,
      page: data.page,
      pageSize: data.pageSize,
      totalPages: Math.max(1, Math.ceil(total / data.pageSize)),
    };
  });

export const getIsFollowingArtist = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => z.object({ artistId: z.string().uuid() }).parse(d))
  .handler(async ({ data, context }) => {
    const { data: row } = await context.supabase
      .from("artist_follows")
      .select("id")
      .eq("artist_id", data.artistId)
      .eq("follower_id", context.userId)
      .maybeSingle();
    return { following: !!row };
  });

export const toggleArtistFollow = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => z.object({ artistId: z.string().uuid() }).parse(d))
  .handler(async ({ data, context }) => {
    if (data.artistId === context.userId) {
      throw new Error("You cannot follow yourself");
    }
    const { data: existing } = await context.supabase
      .from("artist_follows")
      .select("id")
      .eq("artist_id", data.artistId)
      .eq("follower_id", context.userId)
      .maybeSingle();

    let following: boolean;
    if (existing) {
      const { error } = await context.supabase
        .from("artist_follows")
        .delete()
        .eq("id", existing.id);
      if (error) throw error;
      following = false;
    } else {
      const { error } = await context.supabase
        .from("artist_follows")
        .insert({ artist_id: data.artistId, follower_id: context.userId });
      if (error) throw error;
      following = true;
    }

    // The follow is already saved: a failed total must not report the action as failed.
    const { data: count, error: countError } = await context.supabase.rpc("get_artist_follower_count", { _artist_id: data.artistId });

    return { following, count: countError ? null : (count ?? 0) };
  });

/** Bounds the batch lookup so one page can't ask the server to scan the whole table. */
export const followedArtistIdsInput = z.object({
  artistIds: z.array(z.string().uuid()).max(500),
});

export const listFollowedArtistIds = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => followedArtistIdsInput.parse(d))
  .handler(async ({ data, context }) => {
    if (data.artistIds.length === 0) return { followedIds: [] as string[] };
    const { data: rows, error } = await context.supabase
      .from("artist_follows")
      .select("artist_id")
      .eq("follower_id", context.userId)
      .in("artist_id", data.artistIds);
    if (error) throw error;
    return { followedIds: (rows ?? []).map((r) => r.artist_id as string) };
  });
/** Public followers/following list for the profile connections page. */
export const listFollowConnections = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) =>
    z
      .object({
        userId: z.string().uuid(),
        kind: z.enum(["followers", "following"]),
        limit: z.number().int().min(1).max(200).default(200),
      })
      .parse(d),
  )
  .handler(async ({ data, context }) => {
    const sb = context.supabase;
    // Follow rows are private to their two members; after sign-in is verified the
    // list is read server-side and only public profile details are returned.
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    // Lists are visible for your own account, admins, or public artist/host profiles.
    if (data.userId !== context.userId) {
      const { data: roles } = await supabaseAdmin.from("user_roles").select("user_id, role")
        .in("user_id", [data.userId, context.userId]).in("role", ["artist", "host", "admin"]);
      const allowed = (roles ?? []).some((r) =>
        (r.user_id === data.userId && (r.role === "artist" || r.role === "host")) ||
        (r.user_id === context.userId && r.role === "admin"));
      if (!allowed) return { people: [] };
    }
    const matchCol = data.kind === "followers" ? "artist_id" : "follower_id";
    const otherCol = data.kind === "followers" ? "follower_id" : "artist_id";
    const { data: rows, error } = await supabaseAdmin
      .from("artist_follows")
      .select("artist_id, follower_id, created_at")
      .eq(matchCol, data.userId)
      .order("created_at", { ascending: false })
      .limit(data.limit);
    if (error) throw error;
    const ids = (rows ?? []).map((r) => (r as Record<string, string>)[otherCol]);
    const profs = new Map<string, { display_name: string | null; username: string | null; avatar_url: string | null; stage_name: string | null; genre: string | null }>();
    if (ids.length) {
      const { data: p } = await sb
        .from("public_profiles")
        .select("id, display_name, username, avatar_url, stage_name, genre")
        .in("id", ids);
      for (const r of p ?? []) if (r.id) profs.set(r.id, r);
    }
    return {
      people: ids.map((id, i) => {
        const p = profs.get(id);
        return {
          id,
          followedAt: (rows ?? [])[i].created_at as string,
          name: p?.stage_name || p?.display_name || "Tunevio member",
          username: p?.username ?? null,
          avatarUrl: p?.avatar_url ?? null,
          subtitle: p?.genre ?? null,
        };
      }),
    };
  });
