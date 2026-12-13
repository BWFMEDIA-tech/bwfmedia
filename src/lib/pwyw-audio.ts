import { mediaIdentity, mediaObjectPath } from "./storage/media-reference";

/** A purchase authorizes only audio inside its seller's immutable namespace. */
export function purchasedAudioReference(value: string | null, trackArtistId: string | null, sellerId: string): string | null {
  if (!value || !trackArtistId || trackArtistId !== sellerId) return null;
  const identity = mediaIdentity(value, "artist-audio");
  const path = identity ? mediaObjectPath(identity, "artist-audio") : null;
  return path?.startsWith(`play/${sellerId}/`) ? identity : null;
}