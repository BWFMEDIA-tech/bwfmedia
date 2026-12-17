/** Mic Drop Gallery rules shared by the server reader, the page and tests. */
export const MIC_DROP_VIDEO_TYPE = "mic_drop";
export const MIC_DROP_PAGE_SIZE = 12;
export const MIC_DROP_TRENDING_DAYS = 30;
export const MIC_DROP_TABS = ["latest", "trending"] as const;
export const MIC_DROP_SORTS = ["newest", "oldest", "most_likes"] as const;
export type MicDropTab = (typeof MIC_DROP_TABS)[number];
export type MicDropSort = (typeof MIC_DROP_SORTS)[number];

export type MicDropItem = {
  id: string;
  title: string;
  artist_name: string;
  artist_public_id: string | null;
  thumbnail_path: string | null;
  storage_path: string;
  created_at: string;
  /** All-time likes. */
  likes: number;
  /** Likes inside the trending window. */
  recent_likes: number;
};

export function isMicDropVideo(row: { video_type?: string | null }): boolean {
  return row.video_type === MIC_DROP_VIDEO_TYPE;
}

export function defaultMicDropSort(tab: MicDropTab): MicDropSort {
  return tab === "trending" ? "most_likes" : "newest";
}

const newestFirst = (a: MicDropItem, b: MicDropItem) => b.created_at.localeCompare(a.created_at);

/** Filters and orders Mic Drops. Trending only lists videos liked inside the window. */
export function arrangeMicDrops(
  items: readonly MicDropItem[],
  opts: { tab: MicDropTab; sort?: MicDropSort | undefined; q?: string | undefined },
): MicDropItem[] {
  const q = (opts.q ?? "").trim().toLowerCase();
  const sort = opts.sort ?? defaultMicDropSort(opts.tab);
  const rows = items.filter(item =>
    (opts.tab !== "trending" || item.recent_likes > 0) &&
    (!q || item.artist_name.toLowerCase().includes(q) || item.title.toLowerCase().includes(q)));
  if (sort === "oldest") return rows.sort((a, b) => -newestFirst(a, b));
  if (sort === "most_likes") {
    const score = (item: MicDropItem) => (opts.tab === "trending" ? item.recent_likes : item.likes);
    return rows.sort((a, b) => score(b) - score(a) || newestFirst(a, b));
  }
  return rows.sort(newestFirst);
}

/** 987 -> "987", 1240 -> "1.2K", 2_500_000 -> "2.5M". */
export function formatMicDropCount(n: number): string {
  const value = Number.isFinite(n) ? Math.max(0, Math.floor(n)) : 0;
  if (value < 1000) return String(value);
  const [div, unit] = value < 1_000_000 ? [1000, "K"] as const : [1_000_000, "M"] as const;
  const scaled = Math.floor((value / div) * 10) / 10;
  return `${scaled % 1 === 0 ? scaled.toFixed(0) : scaled.toFixed(1)}${unit}`;
}

export function micDropAge(iso: string, now: number = Date.now()): string {
  const days = Math.floor(Math.max(0, now - new Date(iso).getTime()) / 86_400_000);
  if (days < 1) return "Today";
  if (days < 7) return `${days} day${days === 1 ? "" : "s"} ago`;
  if (days < 31) { const w = Math.floor(days / 7); return `${w} week${w === 1 ? "" : "s"} ago`; }
  if (days < 365) { const m = Math.floor(days / 30); return `${m} month${m === 1 ? "" : "s"} ago`; }
  const y = Math.floor(days / 365);
  return `${y} year${y === 1 ? "" : "s"} ago`;
}
