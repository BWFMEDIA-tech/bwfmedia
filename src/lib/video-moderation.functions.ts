import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireAdmin } from "@/lib/admin-guard";
import { reviewOutcome, screenVideo, type ReviewStatus } from "@/lib/video-moderation";
import { MIC_DROP_VIDEO_TYPE } from "@/lib/mic-drops";

const STATUSES = ["pending_review", "approved", "rejected", "needs_revision", "removed"] as const;

export const listVideoModerationQueue = createServerFn({ method: "POST" })
  .middleware([requireAdmin])
  .inputValidator((d: { status?: ReviewStatus }) => z.object({ status: z.enum(STATUSES).optional() }).parse(d))
  .handler(async ({ data }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const sb = supabaseAdmin as any;
    let query = sb.from("videos")
      .select("id, user_id, title, artist, description, category, genre, storage_path, thumbnail_path, external_url, created_at, is_published, review_status, video_type, track_id, project_notes, rights_confirmed_at, rejection_reason, reviewed_at")
      .order("created_at", { ascending: false }).limit(100);
    if (data.status) query = query.eq("review_status", data.status);
    const { data: rows, error } = await query;
    if (error) throw new Error("The video queue could not load.");
    const videos = (rows ?? []) as any[];
    const userIds = [...new Set(videos.map(v => v.user_id))];
    const trackIds = [...new Set(videos.map(v => v.track_id).filter(Boolean))];
    const [profiles, tracks, counts] = await Promise.all([
      userIds.length ? sb.from("profiles").select("id, public_id, display_name, stage_name, created_at").in("id", userIds) : Promise.resolve({ data: [] }),
      trackIds.length ? sb.from("play_tracks").select("id, title").in("id", trackIds) : Promise.resolve({ data: [] }),
      Promise.all(STATUSES.map(async status => {
        const { count } = await sb.from("videos").select("id", { count: "exact", head: true }).eq("review_status", status);
        return [status, count ?? 0] as const;
      })),
    ]);
    const pm = new Map(((profiles.data ?? []) as any[]).map(p => [p.id, p]));
    const tm = new Map(((tracks.data ?? []) as any[]).map(t => [t.id, t.title as string]));
    return {
      counts: Object.fromEntries(counts) as Record<ReviewStatus, number>,
      videos: videos.map(v => {
        const p = pm.get(v.user_id);
        return {
          ...v,
          artist_name: (p?.stage_name || p?.display_name || v.artist || "Unknown artist") as string,
          artist_public_id: (p?.public_id ?? null) as string | null,
          track_title: v.track_id ? tm.get(v.track_id) ?? null : null,
          flags: screenVideo(v),
        };
      }),
    };
  });

export const reviewVideo = createServerFn({ method: "POST" })
  .middleware([requireAdmin])
  .inputValidator((d: { id: string; action: "approve" | "reject" | "request_changes" | "remove"; reason?: string }) =>
    z.object({ id: z.string().uuid(), action: z.enum(["approve", "reject", "request_changes", "remove"]), reason: z.string().trim().max(1000).optional() }).parse(d))
  .handler(async ({ data, context }) => {
    const outcome = reviewOutcome(data.action);
    const reason = data.reason?.trim() || null;
    if (outcome.needsReason && !reason) throw new Error("Add a note for the artist explaining this decision.");
    const ctx = context as any;
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const sb = supabaseAdmin as any;
    const { data: video, error } = await sb.from("videos")
      .update({ review_status: outcome.review_status, is_published: outcome.is_published, rejection_reason: outcome.needsReason ? reason : null, reviewed_at: new Date().toISOString(), reviewed_by: ctx.userId })
      .eq("id", data.id).select("id, user_id, title").maybeSingle();
    if (error || !video) throw new Error("This video could not be updated.");
    await sb.from("admin_audit_log").insert({
      actor_id: ctx.userId, actor_email: ctx.claims?.email ?? null, action: `video_${data.action}`, category: "content",
      target_type: "video", target_id: video.id, summary: `${data.action.replace("_", " ")}: ${video.title}`, metadata: { reason, review_status: outcome.review_status },
    });
    const titles = {
      approve: "Your video is live", reject: "Your video was not approved",
      request_changes: "Your video needs changes", remove: "Your video was removed",
    } as const;
    await sb.from("notifications").insert({
      user_id: video.user_id, actor_id: ctx.userId, type: "video_review", title: titles[data.action],
      body: data.action === "approve" ? `"${video.title}" is now on Tunevio.` : `"${video.title}": ${reason}`,
      link: data.action === "approve" ? `/videos/${video.id}` : "/videos",
    });
    return { ok: true, review_status: outcome.review_status };
  });

/** Admin: add an existing video to the Mic Drop Gallery, or take it out. Review status is untouched. */
export const setMicDropVideo = createServerFn({ method: "POST" })
  .middleware([requireAdmin])
  .inputValidator((d: { id: string; micDrop: boolean }) => z.object({ id: z.string().uuid(), micDrop: z.boolean() }).parse(d))
  .handler(async ({ data, context }) => {
    const ctx = context as any;
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const sb = supabaseAdmin as any;
    let query = sb.from("videos").update({ video_type: data.micDrop ? MIC_DROP_VIDEO_TYPE : null }).eq("id", data.id);
    // Removing only clears the Mic Drop mark, never another category.
    if (!data.micDrop) query = query.eq("video_type", MIC_DROP_VIDEO_TYPE);
    const { data: video, error } = await query.select("id, title, video_type").maybeSingle();
    if (error || !video) throw new Error("This video could not be updated.");
    await sb.from("admin_audit_log").insert({
      actor_id: ctx.userId, actor_email: ctx.claims?.email ?? null, action: data.micDrop ? "video_mic_drop_add" : "video_mic_drop_remove", category: "content",
      target_type: "video", target_id: video.id, summary: `${data.micDrop ? "Added to" : "Removed from"} Mic Drop Gallery: ${video.title}`, metadata: { video_type: video.video_type },
    });
    return { ok: true, micDrop: video.video_type === MIC_DROP_VIDEO_TYPE };
  });
