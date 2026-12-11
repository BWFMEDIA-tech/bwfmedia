import { z } from "zod";
import { MEDIA_BUCKETS, type MediaBucket, type R2Reference } from "./media-reference";

// Existing upload screens/bucket limits; metadata acceptance does not replace
// catalog insert triggers or consume/grant artist entitlements.
const MAX_BYTES: Record<MediaBucket, number> = {
  "artist-audio": 50 * 1024 * 1024, avatars: 8 * 1024 * 1024,
  videos: 2 * 1024 * 1024 * 1024, "store-products": 5 * 1024 * 1024,
  "event-flyers": 10 * 1024 * 1024, "announcement-media": 100 * 1024 * 1024,
  "distribution-assets": 400 * 1024 * 1024, "stream-recordings": 0,
};

export const mediaUploadInput = z.object({
  bucket: z.enum(MEDIA_BUCKETS),
  filename: z.string().min(1).max(200),
  contentType: z.string().regex(/^[a-z0-9.+-]+\/[a-z0-9.+-]+$/i),
  size: z.number().int().positive(),
});
export type MediaUploadInput = z.infer<typeof mediaUploadInput>;

export function validateMediaUpload(input: MediaUploadInput): void {
  if (input.size > MAX_BYTES[input.bucket]) throw new Error("This file exceeds the existing upload limit.");
  const type = input.contentType.toLowerCase();
  const image = ["image/jpeg", "image/png", "image/webp", "image/gif", "image/avif"].includes(type);
  const audio = type.startsWith("audio/") || type === "video/webm";
  const video = ["video/mp4", "video/webm", "video/quicktime", "video/ogg"].includes(type);
  const valid = input.bucket === "artist-audio" ? audio
    : input.bucket === "videos" ? image || video
    : input.bucket === "distribution-assets" ? image || audio
    : input.bucket === "announcement-media" ? image || video || audio
    : image;
  if (!valid || input.bucket === "stream-recordings") throw new Error("This file type is not supported here.");
  if (input.bucket === "event-flyers" && !["image/jpeg", "image/png", "image/webp"].includes(type)) throw new Error("This file type is not supported here.");
}

export function uploadReference(input: MediaUploadInput, ownerId: string, uploadId: string): R2Reference {
  const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
  if (!uuid.test(ownerId) || !uuid.test(uploadId)) throw new Error("Invalid upload identity");
  validateMediaUpload(input);
  const filename = input.filename.replace(/[^A-Za-z0-9_.-]/g, "_").slice(-120);
  return { bucket: input.bucket, path: `${input.bucket === "artist-audio" ? "play/" : ""}${ownerId}/r2-${uploadId}-${filename}` };
}

export function verifyUploadedMetadata(expected: { size: number; contentType: string }, actual: { size: number; contentType: string }): void {
  if (expected.size !== actual.size || expected.contentType.toLowerCase() !== actual.contentType.split(";")[0]?.toLowerCase()) {
    throw new Error("Uploaded file verification failed. Please upload it again.");
  }
}

export type UploadAccess = {
  hasRole: (role: "admin") => Promise<boolean>;
  checkSongs: () => Promise<void>;
  checkVideos: () => Promise<void>;
  canManageEvents: () => Promise<boolean>;
};

export async function authorizeMediaUpload(input: MediaUploadInput, access: UploadAccess): Promise<void> {
  validateMediaUpload(input);
  if (input.bucket === "announcement-media") {
    if (!(await access.hasRole("admin"))) throw new Error("Administrator access required.");
  } else if (input.bucket === "artist-audio") {
    await access.checkSongs();
  } else if (input.bucket === "videos" && input.contentType.startsWith("video/")) {
    await access.checkVideos();
  } else if (input.bucket === "event-flyers" && !(await access.canManageEvents())) {
    throw new Error("Event management access required.");
  }
}