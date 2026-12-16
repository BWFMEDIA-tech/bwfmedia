/**
 * The one rule for which videos are public: published AND approved.
 * Mirrors public.video_is_public() used by the videos read policies, so
 * lists, direct links, the sitemap and playback signing always agree.
 */
export type VideoVisibility = { is_published: boolean | null; review_status?: string | null };

export function isPublicVideo(row: VideoVisibility): boolean {
  return row.is_published === true && row.review_status === "approved";
}

/** Narrows any videos query to public rows. Owner and admin readers skip this. */
export function onlyPublicVideos<Q extends { eq: (column: any, value: any) => Q }>(query: Q): Q {
  return query.eq("is_published", true).eq("review_status", "approved");
}
