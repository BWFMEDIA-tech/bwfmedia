import { isPublicVideo, type VideoVisibility } from "./video-visibility";

/** Private owner rows belong only to My Videos, including during tab transitions. */
export function visibleVideoRows<T extends { user_id: string } & VideoVisibility>(rows: T[], tab: string, userId: string | null) {
  return rows.filter(row => tab === 'My Videos' ? row.user_id === userId : isPublicVideo(row));
}
