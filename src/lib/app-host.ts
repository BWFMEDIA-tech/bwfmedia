/** app.tunevio.com serves the music app; its root opens Home, never the landing page. */
export function isAppHost(hostname: string): boolean {
  return /^app\./i.test(hostname);
}

/** Shared artist, song and video links always open in the music app, whatever address the sharer is on. */
export const APP_SHARE_ORIGIN = "https://app.tunevio.com";

export function appShareUrl(path: string): string {
  const clean = path.startsWith("/") && !path.startsWith("//") ? path : "/";
  return `${APP_SHARE_ORIGIN}${clean}`;
}
