import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { onlyPublicVideos } from "./video-visibility";
import {
  MIC_DROP_PAGE_SIZE, MIC_DROP_SORTS, MIC_DROP_TABS, MIC_DROP_TRENDING_DAYS, MIC_DROP_VIDEO_TYPE,
  arrangeMicDrops, type MicDropItem,
} from "./mic-drops";

const MAX_GALLERY_VIDEOS = 500;
const MAX_LIKE_ROWS = 20_000;

const input = z.object({
  tab: z.enum(MIC_DROP_TABS).default("latest"),
  sort: z.enum(MIC_DROP_SORTS).optional(),
  q: z.string().trim().max(60).optional(),
  offset: z.number().int().min(0).max(MAX_GALLERY_VIDEOS).default(0),
});

/** Public Mic Drop Gallery page: approved, published videos marked as a Mic Drop. */
export const listMicDrops = createServerFn({ method: "POST" })
  .inputValidator((d: unknown) => input.parse(d ?? {}))
  .handler(async ({ data }) => {
    const { createPublicDb } = await import("./public-db.server");
    const db = createPublicDb();
    // The anonymous read applies the same public rule as Videos, Discover and direct links.
    const { data: videos, error } = await onlyPublicVideos(
      db.from("videos").select("id, user_id, title, artist, thumbnail_path, storage_path, created_at")
        .eq("video_type", MIC_DROP_VIDEO_TYPE),
    ).order("created_at", { ascending: false }).limit(MAX_GALLERY_VIDEOS);
    if (error) throw new Error("The Mic Drop Gallery could not load.");
    const rows = videos ?? [];
    if (!rows.length) return { items: [] as MicDropItem[], total: 0, nextOffset: null as number | null };

    const userIds = [...new Set(rows.map(v => v.user_id))];
    const { data: profiles } = await db.from("profiles")
      .select("id, public_id, display_name, stage_name").in("id", userIds);
    const artists = new Map((profiles ?? []).map(p => [p.id, p]));

    // Reactions are member-only rows. Read them privileged for these public videos
    // only, and return totals, never who liked what.
    const likes = new Map<string, { all: number; recent: number }>();
    try {
      const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
      const since = Date.now() - MIC_DROP_TRENDING_DAYS * 86_400_000;
      const ids = rows.map(v => v.id);
      for (let from = 0; from < MAX_LIKE_ROWS; from += 1000) {
        const { data: page, error: likeError } = await supabaseAdmin.from("video_reactions")
          .select("video_id, created_at").eq("reaction", "like").in("video_id", ids)
          .order("created_at", { ascending: false }).range(from, from + 999);
        if (likeError) throw likeError;
        for (const r of page ?? []) {
          const entry = likes.get(r.video_id) ?? { all: 0, recent: 0 };
          entry.all += 1;
          if (new Date(r.created_at).getTime() >= since) entry.recent += 1;
          likes.set(r.video_id, entry);
        }
        if ((page ?? []).length < 1000) break;
      }
    } catch (e) {
      console.error("[mic-drops] like totals unavailable", e);
    }

    const all: MicDropItem[] = rows.map(v => {
      const p = artists.get(v.user_id);
      return {
        id: v.id, title: v.title,
        artist_name: p?.stage_name || p?.display_name || v.artist || "Tunevio artist",
        artist_public_id: p?.public_id ?? null,
        thumbnail_path: v.thumbnail_path, storage_path: v.storage_path, created_at: v.created_at,
        likes: likes.get(v.id)?.all ?? 0, recent_likes: likes.get(v.id)?.recent ?? 0,
      };
    });
    const arranged = arrangeMicDrops(all, { tab: data.tab, sort: data.sort, q: data.q });
    const items = arranged.slice(data.offset, data.offset + MIC_DROP_PAGE_SIZE);
    const next = data.offset + items.length;
    return { items, total: arranged.length, nextOffset: next < arranged.length ? next : null };
  });
