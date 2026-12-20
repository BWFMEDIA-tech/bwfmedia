import { getRequestHeader } from "@tanstack/react-start/server";
import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

function slugify(s: string) {
  return s.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 40) || "stream";
}

async function assertCanBroadcast(supabase: any, userId: string) {
  const { data: roles } = await supabase
    .from("user_roles")
    .select("role")
    .eq("user_id", userId);
  // Artists can go live from their own profile (Instagram/TikTok style).
  // Platform staff (admin / host / manager) keep full studio broadcasting.
  const ok = (roles ?? []).some((r: any) =>
    r.role === "admin" || r.role === "host" || r.role === "manager" || r.role === "artist",
  );
  if (!ok) throw new Error("Not authorized to start streams");
}


export const startOrResumeStream = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input) =>
    z.object({
      title: z.string().min(1).max(120).default("BWF Live"),
      category: z.string().min(1).max(80).optional(),
      description: z.string().max(500).optional(),
    }).parse(input),
  )
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context;
    await assertCanBroadcast(supabase, userId);

    // Reuse an existing live stream for this host if any
    const { data: existing } = await supabase
      .from("streams")
      .select("*")
      .eq("host_id", userId)
      .neq("title", "__profile_library__")
      .not("room_name", "like", "profile-library-%")
      .in("status", ["idle", "live"])
      .order("created_at", { ascending: false })
      .limit(1)
      .maybeSingle();

    if (existing) {
      if (existing.status !== "live") {
        await supabase.from("streams")
          .update({
            status: "live",
            started_at: new Date().toISOString(),
            title: data.title,
            category: data.category ?? existing.category ?? null,
            description: data.description ?? existing.description ?? null,
          })
          .eq("id", existing.id);
      }
      return { id: existing.id, room_name: existing.room_name, title: data.title };
    }

    const roomName = `${slugify(data.title)}-${crypto.randomUUID().slice(0, 8)}`;
    const { data: created, error } = await supabase
      .from("streams")
      .insert({
        host_id: userId,
        title: data.title,
        room_name: roomName,
        status: "live",
        started_at: new Date().toISOString(),
        category: data.category ?? null,
        description: data.description ?? null,
      })
      .select("id, room_name, title")
      .single();
    if (error) throw new Error(error.message);
    return created;
  });

export const endStream = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input) => z.object({ streamId: z.string().uuid() }).parse(input))
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context;
    // Only host or admin can end a stream.
    const { data: row } = await supabase
      .from("streams").select("host_id").eq("id", data.streamId).maybeSingle();
    if (!row) throw new Error("Stream not found");
    if (row.host_id !== userId) throw new Error("Only the stream owner can manage this live");
    // External outputs are best-effort and independent. A provider shutdown
    // failure must never prevent the owner from ending the Tunevio stream.
    const { stopDestinationsForStream } = await import("./stream-platforms/multistream.server");
    await stopDestinationsForStream(data.streamId).catch(() => undefined);
    const { error } = await supabase
      .from("streams")
      .update({ status: "ended", ended_at: new Date().toISOString() })
      .eq("id", data.streamId);
    if (error) throw new Error(error.message);
    return { ok: true };
  });

/** Permanently delete a stream. Host or admin only. */
export const deleteStream = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input) => z.object({ streamId: z.string().uuid() }).parse(input))
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context;
    const { data: row } = await supabase
      .from("streams").select("host_id").eq("id", data.streamId).maybeSingle();
    if (!row) throw new Error("Stream not found");
    if (row.host_id !== userId) throw new Error("Only the stream owner can manage this live");
    const { stopDestinationsForStream } = await import("./stream-platforms/multistream.server");
    await stopDestinationsForStream(data.streamId).catch(() => undefined);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { error } = await supabaseAdmin.from("streams").delete().eq("id", data.streamId);
    if (error) throw new Error(error.message);
    return { ok: true };
  });

export const deleteStreamsBulk = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input) =>
    z.object({
      status: z.enum(["live", "ended", "all"]).optional(),
      ids: z.array(z.string().uuid()).max(1000).optional(),
    }).parse(input),
  )
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context;
    const { data: adm } = await supabase
      .from("user_roles").select("role").eq("user_id", userId).eq("role", "admin").maybeSingle();
    if (!adm) throw new Error("Not authorized");
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    // Admin cleanup applies to every host's sessions. Stale "live" sessions are
    // ended (not deleted) so tips, tracks and earnings tied to them are kept.
    if (!data.ids?.length && data.status === "live") {
      const { error, count } = await supabaseAdmin
        .from("streams")
        .update({ status: "ended", ended_at: new Date().toISOString() }, { count: "exact" })
        .eq("status", "live");
      if (error) throw new Error(error.message);
      return { ok: true, deleted: count ?? 0 };
    }
    let q = supabaseAdmin.from("streams").delete({ count: "exact" });
    if (data.ids && data.ids.length) q = q.in("id", data.ids);
    else if (data.status && data.status !== "all") q = q.eq("status", data.status);
    else q = q.not("id", "is", null);
    const { error, count } = await q;
    if (error) throw new Error(error.message);
    return { ok: true, deleted: count ?? 0 };
  });

/** Public profile lookup exposes only the artist's currently live room. */
export const getArtistLiveStream = createServerFn({ method: "GET" })
  .inputValidator((input) => z.object({ artistId: z.string().uuid() }).parse(input))
  .handler(async ({ data }) => {
    const { readLiveDirectory } = await import("./live-directory.server");
    const rows = await readLiveDirectory();
    return rows.find(row => row.host_id === data.artistId && row.kind === "stream") ?? null;
  });

export const getStreamByRoom = createServerFn({ method: "POST" })
  .inputValidator((input) =>
    z.object({ roomName: z.string().min(1).max(128).regex(/^[a-zA-Z0-9_-]+$/) }).parse(input),
  )
  .handler(async ({ data }) => {
    // Public lookup by room: server-side read limited to public-safe columns.
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: row, error } = await (supabaseAdmin as any)
      .from("streams")
      .select("id, title, room_name, status, host_id, mode, stage_locked, started_at")
      .eq("room_name", data.roomName)
      .maybeSingle();
    if (error) throw new Error("Unable to load this room");
    if (!row || row.title === "__profile_library__") return null;
    if (row.status === "live") return row;
    // Rooms that are not live are only visible to their host.
    let uid: string | null = null;
    try {
      const auth = getRequestHeader("authorization") ?? "";
      const token = auth.startsWith("Bearer ") ? auth.slice(7) : "";
      uid = token ? (await supabaseAdmin.auth.getUser(token)).data.user?.id ?? null : null;
    } catch { /* treated as a visitor */ }
    if (uid && uid === row.host_id) return row;
    // Visitors learn nothing about a room that is not live, not even that it exists.
    if (!uid) return null;
    return { id: row.id, room_name: row.room_name, status: row.status, mode: row.mode, title: null, host_id: null, stage_locked: false, started_at: null };
  });

/** Returns the current user's active (idle/live) stream if any. Used to
 *  auto-resume a host's session after a page refresh. */
export const getMyActiveStream = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { supabase, userId } = context;
    const { data } = await supabase
      .from("streams")
      .select("id, room_name, title, status, mode, stage_locked, started_at, host_id, host_transfer_mode, category")
      .eq("host_id", userId)
      .neq("title", "__profile_library__")
      .not("room_name", "like", "profile-library-%")
      .in("status", ["idle", "live"])
      .order("created_at", { ascending: false })
      .limit(1)
      .maybeSingle();
    return data ?? null;
  });

/** Update the thumbnail_url for a stream. Host or admin only. */
export const updateStreamThumbnail = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input) =>
    z.object({
      streamId: z.string().uuid(),
      thumbnailUrl: z.string().min(1).max(2048).nullable(),
    }).parse(input),
  )
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context;
    const { data: row } = await supabase
      .from("streams").select("host_id").eq("id", data.streamId).maybeSingle();
    if (!row) throw new Error("Stream not found");
    if (row.host_id !== userId) throw new Error("Only the stream owner can manage this live");
    const { error } = await supabase
      .from("streams")
      .update({ thumbnail_url: data.thumbnailUrl })
      .eq("id", data.streamId).eq("host_id", userId)
      .select("thumbnail_url").single();
    if (error) throw new Error(error.message);
    return { ok: true, thumbnailUrl: data.thumbnailUrl };
  });