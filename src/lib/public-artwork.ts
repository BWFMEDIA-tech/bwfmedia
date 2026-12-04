import { mediaIdentity, mediaObjectPath } from "./storage/media-reference";
const OWNER_RE = /^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$/;

/** Normalize legacy public URLs, expiring signed URLs, and bucket paths. */
export function avatarObjectPath(input: string): string | null {
  const identity = mediaIdentity(input, "avatars");
  const path = mediaObjectPath(input, "avatars");
  if (!identity || !path || !OWNER_RE.test(path.split("/")[0] ?? "") || !path.includes("/")) return null;
  return identity;
}

export function artworkOwner(input: string): string | null {
  return avatarObjectPath(input) ? mediaObjectPath(input, "avatars")?.split("/")[0] ?? null : null;
}

/** Authenticated queue reads may reveal only the submitted artist's exact cover. */
export function queuedArtworkPaths(rows: { cover_url: string | null; artist_user_id: string | null }[], paths: string[]): Set<string> {
  const candidates = new Set(paths);
  const allowed = new Set<string>();
  for (const row of rows) {
    const path = row.cover_url ? avatarObjectPath(row.cover_url) : null;
    if (path && row.artist_user_id === artworkOwner(path) && candidates.has(path)) allowed.add(path);
  }
  return allowed;
}

/** Signing is restricted to exact current public references, never folder access. */
export async function publicArtworkPaths(admin: any, paths: string[]): Promise<Set<string>> {
  const candidates = [...new Set(paths)].filter((p) => avatarObjectPath(p) === p).slice(0, 500);
  const owners = [...new Set(candidates.map(artworkOwner).filter((owner): owner is string => owner !== null))];
  const allowed = new Set<string>();
  if (!owners.length) return allowed;
  const [profiles, tracks, products] = await Promise.all([
    admin.from("profiles").select("avatar_url, brand_avatar_url, banner_url").in("id", owners),
    admin.from("play_tracks").select("cover_url, status, artist_user_id, streams(title, host_id)").in("status", ["queued", "playing", "completed"])
      .or(owners.map((owner) => `cover_url.like.*${owner}/*`).join(",")),
    admin.from("pwyw_products").select("artwork_url").eq("status", "published").eq("pwyw_enabled", true)
      .or(owners.map((owner) => `artwork_url.like.*${owner}/*`).join(",")),
  ]);
  const references = new Set<string>();
  for (const row of profiles.data ?? []) {
    for (const value of [row.avatar_url, row.brand_avatar_url, row.banner_url]) {
      const path = typeof value === "string" ? avatarObjectPath(value) : null;
      if (path) references.add(path);
    }
  }
  for (const row of tracks.data ?? []) {
    // Queued Arena submissions are not published profile songs. Only the
    // artist's own dedicated profile library makes queued artwork public.
    if (row.status === "queued" && (
      row.streams?.title !== "__profile_library__" ||
      !row.artist_user_id || row.streams?.host_id !== row.artist_user_id
    )) continue;
    const path = typeof row.cover_url === "string" ? avatarObjectPath(row.cover_url) : null;
    if (path) references.add(path);
  }
  for (const row of products.data ?? []) {
    const path = typeof row.artwork_url === "string" ? avatarObjectPath(row.artwork_url) : null;
    if (path) references.add(path);
  }
  for (const path of candidates) if (references.has(path)) allowed.add(path);
  return allowed;
}