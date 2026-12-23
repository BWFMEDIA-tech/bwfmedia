import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { requireAdmin } from "@/lib/admin-guard";
import { FOUNDING_MEMBER_TYPES, FOUNDING_TYPE_LABEL, formatFoundingNumber, isFoundingMemberType, type FoundingList, type FoundingMemberType } from "@/lib/founding-100";

const clean = (e: any, fallback: string) => new Error(typeof e?.message === "string" && e.message.length < 160 ? e.message : fallback);

/** Public: approved founding members and retired numbers. Applications and notes never leave the database. */
export const getFounding100 = createServerFn({ method: "GET" }).handler(async (): Promise<FoundingList> => {
  const { createClient } = await import("@supabase/supabase-js");
  const sb = createClient(process.env["SUPABASE_URL"]!, process.env["SUPABASE_PUBLISHABLE_KEY"]!, {
    auth: { storage: undefined, persistSession: false, autoRefreshToken: false },
  });
  const { data, error } = await (sb as any).rpc("get_founding_members");
  if (error) {
    console.error("[getFounding100]", error);
    return { members: [], retired: [] };
  }
  const list: FoundingList = { members: [], retired: [] };
  for (const r of (data ?? []) as any[]) {
    if (r.state === "member" && r.artist_id) {
      list.members.push({
        number: r.membership_number, artistId: r.artist_id, publicId: r.public_id ?? r.artist_id,
        name: r.name ?? "Member", avatarUrl: r.avatar_url ?? null, genre: r.genre ?? null,
        memberType: isFoundingMemberType(r.member_type) ? r.member_type : "artist",
      });
    } else list.retired.push(r.membership_number);
  }
  return list;
});

/** The signed-in member's own application, if any. */
export const getMyFoundingApplication = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { supabase, userId } = context as any;
    const { data, error } = await supabase.from("founding_artists")
      .select("id, status, membership_number, member_type, artist_name, genre, bio, link, applied_at, decided_at")
      .eq("artist_id", userId).maybeSingle();
    if (error) throw new Error("Your application could not be loaded.");
    return (data ?? null) as null | {
      id: string; status: string; membership_number: number | null; member_type: string; artist_name: string; genre: string | null;
      bio: string | null; link: string | null; applied_at: string; decided_at: string | null;
    };
  });

const applySchema = z.object({
  memberType: z.enum(FOUNDING_MEMBER_TYPES),
  artistName: z.string().trim().min(1).max(80),
  genre: z.string().trim().min(1).max(60),
  bio: z.string().trim().min(1).max(1000),
  link: z.string().trim().max(300).regex(/^https?:\/\//i, "The link must start with http:// or https://"),
});

export const applyFoundingArtist = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: z.input<typeof applySchema>) => applySchema.parse(d))
  .handler(async ({ data, context }) => {
    const { supabase } = context as any;
    const { error } = await supabase.rpc("apply_founding_artist", {
      _artist_name: data.artistName, _genre: data.genre, _bio: data.bio, _link: data.link, _member_type: data.memberType,
    });
    if (error) throw clean(error, "Your application could not be sent.");
    return { ok: true };
  });

/** Admin: every application, the public profile for each, and the assignment history. */
export const adminListFounding = createServerFn({ method: "GET" })
  .middleware([requireAdmin])
  .handler(async ({ context }) => {
    const { supabase } = context as any;
    const [{ data: rows, error }, { data: events }] = await Promise.all([
      supabase.from("founding_artists")
        .select("id, artist_id, status, membership_number, member_type, artist_name, genre, bio, link, applied_at, decided_at")
        .order("applied_at", { ascending: false }).limit(1000),
      supabase.from("founding_artist_events")
        .select("id, founding_id, action, membership_number, artist_name, actor_id, note, created_at")
        .order("created_at", { ascending: false }).limit(300),
    ]);
    if (error) throw new Error("Founding 100 records could not be loaded.");
    const ids = [...new Set([...(rows ?? []).map((r: any) => r.artist_id), ...(events ?? []).map((e: any) => e.actor_id)].filter(Boolean))];
    const profiles = new Map<string, any>();
    if (ids.length) {
      const { data: ps } = await supabase.from("profiles").select("id, public_id, stage_name, display_name, username, avatar_url").in("id", ids);
      for (const p of ps ?? []) profiles.set(p.id, p);
    }
    const nameOf = (id: string | null) => { const p = id ? profiles.get(id) : null; return p ? p.stage_name || p.display_name || p.username || null : null; };
    return {
      rows: (rows ?? []).map((r: any) => ({
        ...r,
        profileName: nameOf(r.artist_id),
        publicId: profiles.get(r.artist_id)?.public_id ?? r.artist_id ?? null,
        avatarUrl: profiles.get(r.artist_id)?.avatar_url ?? null,
      })),
      events: (events ?? []).map((e: any) => ({ ...e, actorName: nameOf(e.actor_id) })),
    };
  });

async function notifyArtist(actorId: string, artistId: string | null, title: string, body: string) {
  if (!artistId) return;
  try {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    await (supabaseAdmin as any).from("notifications").insert({
      user_id: artistId, actor_id: actorId, type: "founding_100", title, body, link: "/founding-100",
    });
  } catch (e) {
    console.error("[founding-100] notification failed", e);
  }
}

const decideSchema = z.object({
  id: z.string().uuid(),
  action: z.enum(["approve", "reject", "revoke", "restore"]),
  number: z.number().int().min(1).max(100).nullable().optional(),
  note: z.string().trim().max(500).optional(),
});

/** Admin: approve, reject, revoke or restore. The database assigns the number and writes the audit entry. */
export const adminDecideFounding = createServerFn({ method: "POST" })
  .middleware([requireAdmin])
  .inputValidator((d: z.input<typeof decideSchema>) => decideSchema.parse(d))
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context as any;
    const { data: number, error } = await supabase.rpc("decide_founding_artist", {
      _id: data.id, _action: data.action, _number: data.action === "approve" ? data.number ?? null : null, _note: data.note || null,
    });
    if (error) throw clean(error, "That change could not be saved.");
    const { data: row } = await supabase.from("founding_artists").select("artist_id, member_type").eq("id", data.id).maybeSingle();
    const title = `You are a Tunevio Founding 100 ${FOUNDING_TYPE_LABEL[isFoundingMemberType(row?.member_type) ? (row.member_type as FoundingMemberType) : "artist"]}`;
    if (data.action === "approve" || data.action === "restore") {
      await notifyArtist(userId, row?.artist_id ?? null, title, `Your permanent membership number is ${formatFoundingNumber(number)}.`);
    } else if (data.action === "reject") {
      await notifyArtist(userId, row?.artist_id ?? null, "Founding 100 application update", "Your Founding 100 application was not approved.");
    }
    return { ok: true, number: (number ?? null) as number | null };
  });

const addSchema = z.object({
  artistId: z.string().uuid(),
  memberType: z.enum(FOUNDING_MEMBER_TYPES),
  number: z.number().int().min(1).max(100).nullable().optional(),
  note: z.string().trim().max(500).optional(),
});

/** Admin: give a membership to any member who has not applied. */
export const adminAddFoundingArtist = createServerFn({ method: "POST" })
  .middleware([requireAdmin])
  .inputValidator((d: z.input<typeof addSchema>) => addSchema.parse(d))
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context as any;
    const { data: number, error } = await supabase.rpc("admin_add_founding_artist", {
      _artist_id: data.artistId, _number: data.number ?? null, _note: data.note || null, _member_type: data.memberType,
    });
    if (error) throw clean(error, "That member could not be added.");
    await notifyArtist(userId, data.artistId, `You are a Tunevio Founding 100 ${FOUNDING_TYPE_LABEL[data.memberType]}`, `Your permanent membership number is ${formatFoundingNumber(number)}.`);
    return { ok: true, number: number as number };
  });

const searchSchema = z.object({ q: z.string().trim().min(2).max(60) });

/** Admin: find any member by name for a direct add, with the roles their account holds. */
export const adminSearchFoundingCandidates = createServerFn({ method: "POST" })
  .middleware([requireAdmin])
  .inputValidator((d: z.input<typeof searchSchema>) => searchSchema.parse(d))
  .handler(async ({ data, context }): Promise<{ id: string; name: string; username: string | null; roles: string[] }[]> => {
    const { supabase } = context as any;
    // Keep only characters that are safe inside a filter expression.
    const term = data.q.replace(/[^\p{L}\p{N} _.\-]/gu, "").trim();
    if (term.length < 2) return [];
    const like = `%${term}%`;
    const { data: ps, error } = await supabase.from("profiles")
      .select("id, public_id, stage_name, display_name, username")
      .or(`stage_name.ilike.${like},display_name.ilike.${like},username.ilike.${like}`)
      .limit(12);
    if (error) throw new Error("Members could not be searched.");
    const roles = new Map<string, string[]>();
    // Other accounts' role rows are private; use the existing role-check RPC.
    await Promise.all((ps ?? []).map(async (p: { id: string }) => {
      const held = await Promise.all(["artist", "host"].map(async (role) => {
        const { data: allowed, error } = await supabase.rpc("has_role", { _user_id: p.id, _role: role });
        if (error) throw new Error("Member types could not be checked.");
        return allowed ? role : null;
      }));
      roles.set(p.id, held.filter((r): r is string => r !== null));
    }));
    return (ps ?? []).map((p: any) => ({
      id: p.id as string,
      name: (p.stage_name || p.display_name || p.username || "Member") as string,
      username: (p.username ?? null) as string | null,
      roles: (roles.get(p.id) ?? []).filter((r) => r === "artist" || r === "host"),
    }));
  });
