import { profileLiveSession } from "../profile-live";
import type { DirectoryRow } from "../live-directory";

export function artistLivePreview(entries: DirectoryRow[], artistId: string) {
  const session = profileLiveSession(entries, artistId);
  return session ? { id: session.id, title: session.title, viewers: session.viewer_count, startedAt: session.started_at } : null;
}

export function livePreviewImage(artistId: string, live: { id: string; startedAt: string | null } | null) {
  if (!live) return null;
  const version = encodeURIComponent(`${live.id}:${live.startedAt ?? "live"}`);
  return `https://tunevio.com/api/public/live-card/${encodeURIComponent(artistId)}?v=${version}`;
}

export function escapeCardText(text: string) {
  return text.replace(/[&<>"']/g, (character) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&apos;" })[character] ?? "");
}