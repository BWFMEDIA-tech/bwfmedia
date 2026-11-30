import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

const PlaybackSource = z.discriminatedUnion("kind", [
  z.object({ kind: z.literal("stage"), stage_room_ids: z.array(z.string().uuid()).default([]) }),
  z.object({ kind: z.literal("upload"), asset_url: z.string().url() }),
  z.object({ kind: z.literal("prerecord"), recording_id: z.string().uuid() }),
  z.object({ kind: z.literal("external"), url: z.string().url().refine(u => u.startsWith("https://")) }),
]);

async function sbPublic() {
  // Lazily build a publishable-key server client (anon-scoped reads).
  const { createClient } = await import("@supabase/supabase-js");
  const url = process.env.SUPABASE_URL;
  const key = process.env.SUPABASE_PUBLISHABLE_KEY;
  if (!url || !key) throw new Error("Broadcast temporarily unavailable");
  return createClient(
    url,
    key,
    { auth: { storage: undefined, persistSession: false, autoRefreshToken: false },
      global: { fetch: (input, init) => {
        const headers = new Headers(init?.headers);
        if (key.startsWith("sb_") && headers.get("Authorization") === `Bearer ${key}`) headers.delete("Authorization");
        headers.set("apikey", key);
        return fetch(input, { ...init, headers });
      } },
    },
  );
}

/** Create a Broadcast owned by the caller. */
export const createBroadcast = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input) =>
    z.object({
      stream_title: z.string().min(1).max(200).optional(),
      description: z.string().max(2000).optional(),
      scheduled_for: z.string().datetime().optional(),
      playback_source: PlaybackSource.optional(),
      stage_room_id: z.string().uuid().optional(),
    }).parse(input ?? {}),
  )
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context;
    const playback = data.playback_source ?? {
      kind: "stage" as const,
      stage_room_ids: data.stage_room_id ? [data.stage_room_id] : [],
    };
    const { data: row, error } = await supabase
      .from("broadcasts")
      .insert({
        host_id: userId,
        stream_title: data.stream_title ?? "Untitled Broadcast",
        description: data.description ?? null,
        scheduled_for: data.scheduled_for ?? null,
        playback_source: playback,
      })
      .select("*")
      .single();
    if (error) throw new Error(error.message);

    if (playback.kind === "stage" && playback.stage_room_ids.length > 0) {
      const links = playback.stage_room_ids.map((sid, i) => ({
        broadcast_id: row.id,
        stage_room_id: sid,
        role: i === 0 ? "primary" : "secondary",
      }));
      await supabase.from("broadcast_stage_links").insert(links);
    }

    return row;
  });

/** Public read for shareable broadcast pages. */
export const getBroadcast = createServerFn({ method: "GET" })
  .inputValidator((input) => z.object({ id: z.string().uuid() }).parse(input))
  .handler(async ({ data }) => {
    const { readLiveDirectory } = await import("./live-directory.server");
    const directory = await readLiveDirectory();
    const row = directory.find(r => r.kind === "broadcast" && r.id === data.id);
    if (!row) return null;
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: links, error } = await supabaseAdmin.from("broadcast_stage_links")
      .select("stage_room_id,role").eq("broadcast_id", data.id);
    if (error) throw new Error("Broadcast temporarily unavailable");
    const liveStages = new Set(directory.filter(r => r.kind === "stage").map(r => r.id));
    const stageLinks = (links ?? []).filter(l => liveStages.has(l.stage_room_id));
    return { id: row.id, host_id: row.host_id, stream_title: row.title, description: row.description,
      stream_status: "live", viewer_count: row.viewer_count,
      playback_source: { kind: "stage", stage_room_ids: stageLinks.map(l => l.stage_room_id) },
      stage_links: stageLinks };
  });

/** Owner-facing metadata stays authenticated and is never returned by public discovery. */
export const getManagedBroadcast = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input) => z.object({ id: z.string().uuid() }).parse(input))
  .handler(async ({ data, context }) => {
    const { data: row, error } = await context.supabase.from("broadcasts").select("*")
      .eq("id", data.id).eq("host_id", context.userId).maybeSingle();
    if (error) throw new Error("Broadcast temporarily unavailable");
    return row;
  });

/** Start the broadcast (mark live, set started_at). Does not touch stage rooms. */
export const startBroadcast = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input) =>
    z.object({
      id: z.string().uuid(),
      stage_room_ids: z.array(z.string().uuid()).optional(),
    }).parse(input),
  )
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context;

    if (data.stage_room_ids && data.stage_room_ids.length > 0) {
      const links = data.stage_room_ids.map((sid, i) => ({
        broadcast_id: data.id,
        stage_room_id: sid,
        role: i === 0 ? "primary" : "secondary",
      }));
      await supabase
        .from("broadcast_stage_links")
        .upsert(links, { onConflict: "broadcast_id,stage_room_id" });
    }

    const { error } = await supabase
      .from("broadcasts")
      .update({ stream_status: "live", started_at: new Date().toISOString() })
      .eq("id", data.id)
      .eq("host_id", userId);
    if (error) throw new Error("Could not start broadcast. Please try again or create a new broadcast.");
    return { ok: true };
  });

/** End the broadcast. Does NOT end any linked stage rooms. */
export const endBroadcast = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input) => z.object({ id: z.string().uuid() }).parse(input))
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context;
    const { error } = await supabase
      .from("broadcasts")
      .update({ stream_status: "ended", ended_at: new Date().toISOString() })
      .eq("id", data.id)
      .eq("host_id", userId);
    if (error) throw new Error(error.message);
    return { ok: true };
  });

/** Patch broadcast metadata (title, description, featured_content, playback_source). */
export const updateBroadcast = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input) =>
    z.object({
      id: z.string().uuid(),
      stream_title: z.string().min(1).max(200).optional(),
      description: z.string().max(2000).optional(),
      featured_content: z.record(z.string(), z.any()).optional(),
      playback_source: PlaybackSource.optional(),
    }).parse(input),
  )
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context;
    const patch: Record<string, unknown> = {};
    if (data.stream_title !== undefined) patch.stream_title = data.stream_title;
    if (data.description !== undefined) patch.description = data.description;
    if (data.featured_content !== undefined) patch.featured_content = data.featured_content;
    if (data.playback_source !== undefined) patch.playback_source = data.playback_source;
    const { error } = await supabase
      .from("broadcasts")
      .update(patch as never)
      .eq("id", data.id)
      .eq("host_id", userId);
    if (error) throw new Error(error.message);
    return { ok: true };
  });

/** Link a stage room to a broadcast (one broadcast → many stages). */
export const linkStageToBroadcast = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input) =>
    z.object({
      broadcast_id: z.string().uuid(),
      stage_room_id: z.string().uuid(),
      role: z.enum(["primary", "secondary"]).default("secondary"),
    }).parse(input),
  )
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context;
    const { data: b } = await supabase
      .from("broadcasts").select("host_id").eq("id", data.broadcast_id).maybeSingle();
    if (!b || b.host_id !== userId) throw new Error("Not authorized");
    const { error } = await supabase
      .from("broadcast_stage_links")
      .upsert({
        broadcast_id: data.broadcast_id,
        stage_room_id: data.stage_room_id,
        role: data.role,
      }, { onConflict: "broadcast_id,stage_room_id" });
    if (error) throw new Error(error.message);
    return { ok: true };
  });

/** Unlink a stage room from a broadcast. */
export const unlinkStageFromBroadcast = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input) =>
    z.object({
      broadcast_id: z.string().uuid(),
      stage_room_id: z.string().uuid(),
    }).parse(input),
  )
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context;
    const { data: b } = await supabase
      .from("broadcasts").select("host_id").eq("id", data.broadcast_id).maybeSingle();
    if (!b || b.host_id !== userId) throw new Error("Not authorized");
    const { error } = await supabase
      .from("broadcast_stage_links")
      .delete()
      .eq("broadcast_id", data.broadcast_id)
      .eq("stage_room_id", data.stage_room_id);
    if (error) throw new Error(error.message);
    return { ok: true };
  });

/** Caller's own broadcasts. */
export const listMyBroadcasts = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { supabase, userId } = context;
    const { data, error } = await supabase
      .from("broadcasts")
      .select("id, stream_title, stream_status, viewer_count, scheduled_for, started_at, ended_at, created_at")
      .eq("host_id", userId)
      .order("created_at", { ascending: false })
      .limit(50);
    if (error) throw new Error(error.message);
    return data ?? [];
  });

/** Public list of currently-live broadcasts. */
export const listLiveBroadcasts = createServerFn({ method: "GET" })
  .handler(async () => {
    const sb = await sbPublic();
    const { data, error } = await sb
      .from("broadcasts")
      .select("id, host_id, stream_title, description, viewer_count, started_at")
      .eq("stream_status", "live")
      .order("started_at", { ascending: false })
      .limit(50);
    if (error) throw new Error(error.message);
    return data ?? [];
  });
/** External stream links (YouTube, Twitch, etc.) must be plain https URLs. */
export function safeStreamUrl(raw: string): string | null {
  try {
    const u = new URL(raw.trim());
    return u.protocol === "https:" && u.hostname.includes(".") ? u.toString() : null;
  } catch { return null; }
}

/** Artist starts a live session pointing at their own external stream URL. Ends any prior link session. */
export const startLinkBroadcast = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input) => z.object({
    stream_title: z.string().trim().min(1).max(200),
    url: z.string().max(2000),
  }).parse(input))
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context;
    const url = safeStreamUrl(data.url);
    if (!url) throw new Error("Enter a valid https:// stream link");
    const { data: isArtist } = await supabase.rpc("has_role", { _user_id: userId, _role: "artist" });
    if (!isArtist) throw new Error("Only artists can start a broadcast");
    const now = new Date().toISOString();
    await supabase.from("broadcasts").update({ stream_status: "ended", ended_at: now })
      .eq("host_id", userId).eq("stream_status", "live").contains("playback_source", { kind: "external" });
    const { data: row, error } = await supabase.from("broadcasts").insert({
      host_id: userId, stream_title: data.stream_title, playback_source: { kind: "external", url },
      stream_status: "live", started_at: now,
    }).select("id").single();
    if (error) throw new Error("Could not start broadcast");
    return { id: row.id };
  });

/** Caller's current live link session, if any. */
export const getMyLinkBroadcast = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { data, error } = await context.supabase.from("broadcasts")
      .select("id, stream_title, playback_source, started_at")
      .eq("host_id", context.userId).eq("stream_status", "live")
      .contains("playback_source", { kind: "external" })
      .order("started_at", { ascending: false }).limit(1).maybeSingle();
    if (error) throw new Error("Broadcast temporarily unavailable");
    return data ? { ...data, url: (data.playback_source as { url?: string })?.url ?? "" } : null;
  });

/** Public list of artists currently live via an external stream link. */
export const listLinkBroadcasts = createServerFn({ method: "GET" })
  .handler(async () => {
    const { supabaseAdmin: db } = await import("@/integrations/supabase/client.server");
    const { data, error } = await db.from("broadcasts")
      .select("id, host_id, stream_title, playback_source, started_at")
      .eq("stream_status", "live").contains("playback_source", { kind: "external" })
      .order("started_at", { ascending: false }).limit(50);
    if (error) throw new Error("Broadcasts temporarily unavailable");
    const ids = [...new Set((data ?? []).map(r => r.host_id))];
    const { data: profiles } = ids.length
      ? await db.from("profiles").select("id, display_name, stage_name").in("id", ids)
      : { data: [] as { id: string; display_name: string | null; stage_name: string | null }[] };
    const names = new Map((profiles ?? []).map(p => [p.id, p.stage_name || p.display_name || "Artist"]));
    return (data ?? []).flatMap(r => {
      const url = safeStreamUrl((r.playback_source as { url?: string })?.url ?? "");
      return url ? [{ id: r.id, host_id: r.host_id, title: r.stream_title, url, started_at: r.started_at, artist: names.get(r.host_id) ?? "Artist" }] : [];
    });
  });
