export const HOME_CATALOG_LIMIT = 30;
export const ARTIST_DISCOVERY_DAYS = 30;
export const DISCOVER_RECENT_ARTIST_LIMIT = 12;

export function discoverRecentArtists<T>(artists: readonly T[]): T[] {
  return artists.slice(0, DISCOVER_RECENT_ARTIST_LIMIT);
}

export function artistSignupCutoff(now: number): string {
  return new Date(now - ARTIST_DISCOVERY_DAYS * 24 * 60 * 60 * 1000).toISOString();
}

export function recentArtistSignups<T extends { id: string; created_at: string }>(
  rows: readonly T[], artistIds: ReadonlySet<string>, now: number,
): T[] {
  const cutoff = Date.parse(artistSignupCutoff(now));
  return rows.filter((row) => {
    const joined = Date.parse(row.created_at);
    return artistIds.has(row.id) && joined >= cutoff && joined <= now;
  }).sort((a, b) => Date.parse(b.created_at) - Date.parse(a.created_at)).slice(0, HOME_CATALOG_LIMIT);
}