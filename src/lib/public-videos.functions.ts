import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { onlyPublicVideos } from "./video-visibility";

export const getPublicVideoDetail = createServerFn({ method: "POST" })
  .inputValidator(d => z.object({ id: z.uuid() }).parse(d))
  .handler(async ({ data }) => {
    const { createPublicDb } = await import('./public-db.server');
    const db = createPublicDb();
    // Direct links follow the same public rule as the lists and the guest signer.
    const { data: video, error } = await onlyPublicVideos(db.from('videos').select('*').eq('id', data.id)).maybeSingle();
    if (error) throw new Error('Video could not load');
    if (!video) return { video: null, artist: null };
    const { data: artist } = await db.from('profiles')
      .select('id, public_id, display_name, stage_name, username, avatar_url').eq('id', video.user_id).maybeSingle();
    return { video, artist };
  });