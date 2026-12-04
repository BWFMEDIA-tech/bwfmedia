export const MEDIA_BUCKETS = [
  "artist-audio", "avatars", "videos", "store-products", "event-flyers",
  "announcement-media", "distribution-assets", "stream-recordings",
] as const;

export type MediaBucket = typeof MEDIA_BUCKETS[number];
export type R2Reference = { bucket: MediaBucket; path: string };

/** Canonical references preserve the original logical bucket and object key. */
export function parseR2Reference(value: string): R2Reference | null {
  const match = /^r2:\/\/([^/]+)\/(.+)$/.exec(value);
  const bucket = match?.[1];
  const path = match?.[2];
  if (!bucket || !path || !MEDIA_BUCKETS.some((item) => item === bucket)) return null;
  // Reject encoded separators/traversal and filters, not just literal ../.
  if (path.length > 1024 || /[%\\?#\u0000-\u001f\u007f]/.test(path)) return null;
  if (path.split("/").some((part) => !part || part === "." || part === "..")) return null;
  return { bucket: bucket as MediaBucket, path };
}

export function r2ObjectKey(reference: R2Reference): string {
  const parsed = parseR2Reference(`r2://${reference.bucket}/${reference.path}`);
  if (!parsed) throw new Error("Invalid media reference");
  return `${parsed.bucket}/${parsed.path}`;
}

/** Provider identity is part of authorization: a legacy key never grants its R2 twin. */
export function mediaIdentity(value: string, bucket: MediaBucket): string | null {
  if (value.startsWith("r2:")) {
    const reference = parseR2Reference(value);
    return reference?.bucket === bucket ? value : null;
  }
  let path = value;
  if (value.includes("/storage/")) {
    const match = /\/storage\/v1\/object\/(?:public|sign|authenticated)\/([^/]+)\/(.+)$/.exec(value.split("?")[0] ?? "");
    if (match?.[1] !== bucket || !match[2]) return null;
    path = match[2];
  }
  // Canonical validation is shared, but the returned legacy identity stays legacy.
  return parseR2Reference(`r2://${bucket}/${path}`) ? path : null;
}

export function mediaObjectPath(value: string, bucket: MediaBucket): string | null {
  const identity = mediaIdentity(value, bucket);
  return identity?.startsWith("r2:") ? parseR2Reference(identity)?.path ?? null : identity;
}