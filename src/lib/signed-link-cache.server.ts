/**
 * Reuses already-prepared picture links between requests so every visitor
 * receives the same link for the same resized picture. Access is still
 * checked on every request before a link is handed out.
 */
type Entry = { url: string; expiresAt: number };
const MAX_ENTRIES = 4000;
const links = new Map<string, Entry>();

export function signedLinkKey(path: string, version: string | null, width: number): string {
  return `${path}${version ? `@${version}` : ""}#${width}`;
}

/** A saved link is reused only while at least half the requested lifetime remains. */
export function reuseSignedLink(key: string, lifetimeSeconds: number, now: number): Entry | null {
  const hit = links.get(key);
  if (!hit) return null;
  if (hit.expiresAt - now < (lifetimeSeconds * 1000) / 2) {
    links.delete(key);
    return null;
  }
  return hit;
}

export function saveSignedLink(key: string, url: string, lifetimeSeconds: number, now: number): Entry {
  if (links.size >= MAX_ENTRIES) {
    const oldest = links.keys().next().value;
    if (oldest !== undefined) links.delete(oldest);
  }
  const entry = { url, expiresAt: now + lifetimeSeconds * 1000 };
  links.set(key, entry);
  return entry;
}

export function clearSignedLinks(): void {
  links.clear();
}
