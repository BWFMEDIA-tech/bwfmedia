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

/** tunevio.com and www.tunevio.com are the public website; the app portal lives on app.tunevio.com. */
export function isWebsiteHost(hostname: string): boolean {
  return /^(www\.)?tunevio\.com$/i.test(hostname);
}

/**
 * Sign In and Join links: the public website hands off to the app portal, while the
 * installed app, the preview and the portal itself stay on their own address.
 */
export function accountEntryHref(path: string, hostname: string, native: boolean): string {
  const allowed = /^\/(login|signup)([?#]|$)/.test(path);
  if (!allowed || native || !isWebsiteHost(hostname)) return allowed ? path : "/login";
  return `${APP_SHARE_ORIGIN}${path}`;
}
