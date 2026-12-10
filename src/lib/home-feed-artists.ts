// Home/Library feed rule: only songs uploaded by accounts holding the artist
// role may appear. Uploads from listeners, members, hosts or admins are hidden.
export function onlyArtistTracks<T extends { artist_user_id?: string | null }>(
  rows: readonly T[] | null | undefined,
  artistIds: ReadonlySet<string>,
): T[] {
  return (rows ?? []).filter(
    (r) => !!r.artist_user_id && artistIds.has(r.artist_user_id as string),
  );
}

// Home rule: songs without artwork never appear on the home page.
export function onlyWithArtwork<T extends { cover_url?: string | null }>(rows: readonly T[]): T[] {
  return rows.filter((r) => typeof r.cover_url === "string" && r.cover_url.trim() !== "");
}

// New Releases rule: one entry per release. Tracks have no album field, so
// songs by the same artist sharing the same artwork count as one album and
// only the first (newest) is shown; singles show once.
export function onePerRelease<T extends { artist_user_id?: string | null; cover_url?: string | null }>(
  rows: readonly T[],
): T[] {
  const seen = new Set<string>();
  return rows.filter((r) => {
    const key = `${r.artist_user_id ?? ""}|${(r.cover_url ?? "").trim()}`;
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

// New Releases rule: one entry per artist. Rows arrive newest-first, so the
// first track seen for each artist is their latest release.
export function onePerArtist<T extends { artist_user_id?: string | null }>(rows: readonly T[]): T[] {
  const seen = new Set<string>();
  return rows.filter((r) => {
    const key = r.artist_user_id ?? "";
    if (!key || seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

/** Profile uploads share the public shelf without exposing other live queues. */
export function newestArtistReleases<T extends {
  artist_user_id?: string | null; cover_url?: string | null; created_at: string;
}>(rows: readonly T[], artistIds: ReadonlySet<string>, limit: number): T[] {
  const eligible = onlyWithArtwork(onlyArtistTracks(rows, artistIds));
  return onePerArtist([...eligible].sort((a, b) => Date.parse(b.created_at) - Date.parse(a.created_at))).slice(0, limit);
}

/** Newest-first songs mixed across artists: round-robin by artist, at most `perArtist` each. */
export function mixArtists<T extends { artist_user_id?: string | null }>(rows: readonly T[], perArtist = 2): T[] {
  const buckets = new Map<string, T[]>();
  for (const r of rows) {
    const key = r.artist_user_id ?? "";
    const b = buckets.get(key) ?? [];
    if (b.length < perArtist) b.push(r);
    buckets.set(key, b);
  }
  const lists = [...buckets.values()];
  const out: T[] = [];
  for (let i = 0; i < perArtist; i++) for (const l of lists) { const item = l[i]; if (item) out.push(item); }
  return out;
}
