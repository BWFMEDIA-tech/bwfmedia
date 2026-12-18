import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { requireAdmin } from "@/lib/admin-guard";
import { formatFoundingNumber, type FoundingList } from "@/lib/founding-100";

const clean = (e: any, fallback: string) => new Error(typeof e?.message === "string" && e.message.length < 160 ? e.message : fallback);

/** Public: approved founding artists and retired numbers. Applications and notes never leave the database. */
export const getFounding100 = createServerFn({ method: "GET" }).handler(async (): Promise<FoundingList> => {
  const { createClient } = await import("@supabase/supabase-js");
  const sb = createClient(process.env["SUPABASE_URL"]!, process.env["SUPABASE_PUBLISHABLE_KEY"]!, {
    auth: { storage: undefined, persistSession: false, autoRefreshToken: false },
  });
  const { data, error } = await (sb as any).rpc("get_founding_100");
  if (error) {
    console.error("[getFounding100]", error);
    return { members: [], retired: [] };
  }
  const list: FoundingList = { members: [], retired: [] };
  for (const r of (data ?? []) as any[]) {
    if (r.state === "member" && r.artist_id) {
      list.members.push({
        number: r.membership_number, artistId: r.artist_id, publicId: r.public_id ?? r.artist_id,
        name: r.name ?? "Artist", avatarUrl: r.avatar_url ?? null, genre: r.genre ?? null,
      });
    } else list.retired.push(r.membership_number);
  }
  return list;
});

/** The signed-in artist's own application, if any. */
export const getMyFoundingApplication = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { supabase, userId } = context as any;
    const { data, error } = await supabase.from("founding_artists")
      .select("id, status, membership_number, artist_name, genre, bio, link, applied_at, decided_at")
      .eq("artist_id", userId).maybeSingle();
    if (error) throw new Error("Your application could not be loaded.");
    return (data ?? null) as null | {
      id: string; status: string; membership_number: number | null; artist_name: string; genre: string | null;
      bio: string | null; link: string | null; applied_at: string; decided_at: string | null;
    };
  });

const applySchema = z.object({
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
      _artist_name: data.artistName, _genre: data.genre, _bio: data.bio, _link: data.link,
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
        .select("id, artist_id, status, membership_number, artist_name, genre, bio, link, applied_at, decided_at")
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
    const { data: row } = await supabase.from("founding_artists").select("artist_id").eq("id", data.id).maybeSingle();
    if (data.action === "approve" || data.action === "restore") {
      await notifyArtist(userId, row?.artist_id ?? null, "You are a Tunevio Founding 100 Artist", `Your permanent membership number is ${formatFoundingNumber(number)}.`);
    } else if (data.action === "reject") {
      await notifyArtist(userId, row?.artist_id ?? null, "Founding 100 application update", "Your Founding 100 application was not approved.");
    }
    return { ok: true, number: (number ?? null) as number | null };
  });

const addSchema = z.object({
  artistId: z.string().uuid(),
  number: z.number().int().min(1).max(100).nullable().optional(),
  note: z.string().trim().max(500).optional(),
});

/** Admin: give a membership to an artist who has not applied. */
export const adminAddFoundingArtist = createServerFn({ method: "POST" })
  .middleware([requireAdmin])
  .inputValidator((d: z.input<typeof addSchema>) => addSchema.parse(d))
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context as any;
    const { data: number, error } = await supabase.rpc("admin_add_founding_artist", {
      _artist_id: data.artistId, _number: data.number ?? null, _note: data.note || null,
    });
    if (error) throw clean(error, "That artist could not be added.");
    await notifyArtist(userId, data.artistId, "You are a Tunevio Founding 100 Artist", `Your permanent membership number is ${formatFoundingNumber(number)}.`);
    return { ok: true, number: number as number };
  });
