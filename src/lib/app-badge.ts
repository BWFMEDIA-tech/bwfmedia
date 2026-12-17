import { isNativeApp } from "./native-app";

/** Largest number the app icon shows; iOS and launchers have no use for more. */
export const APP_BADGE_MAX = 9999;

/** The number for the app icon: the unread total, never negative or fractional. */
export function appBadgeCount(unread: unknown): number {
  const n = typeof unread === "number" ? unread : Number(unread);
  if (!Number.isFinite(n) || n <= 0) return 0;
  return Math.min(Math.floor(n), APP_BADGE_MAX);
}

type BadgeNavigator = Navigator & {
  setAppBadge?: (count?: number) => Promise<void>;
  clearAppBadge?: () => Promise<void>;
};

async function nativeBadge() {
  const { Badge } = await import("@capawesome/capacitor-badge");
  return Badge;
}

/** "granted" | "prompt" | "denied" | "unsupported" for the installed app's icon badge. */
export async function nativeBadgePermission(): Promise<string> {
  if (!isNativeApp()) return "unsupported";
  try {
    const badge = await nativeBadge();
    if (!(await badge.isSupported()).isSupported) return "unsupported";
    return (await badge.checkPermissions()).display;
  } catch { return "unsupported"; }
}

/** Asks the phone for permission. Call only from the user's own opt-in in Settings. */
export async function requestNativeBadgePermission(): Promise<string> {
  if (!isNativeApp()) return "unsupported";
  try { return (await (await nativeBadge()).requestPermissions()).display; }
  catch { return "unsupported"; }
}

/**
 * Shows the unread total on the app icon, or clears it at zero. Never prompts,
 * and never throws: older installed builds and plain browser tabs have no badge.
 */
export async function setAppIconBadge(unread: number): Promise<void> {
  if (typeof window === "undefined") return;
  const count = appBadgeCount(unread);
  try {
    if (isNativeApp()) {
      const badge = await nativeBadge();
      if ((await badge.checkPermissions()).display !== "granted") return;
      if (count > 0) await badge.set({ count }); else await badge.clear();
      return;
    }
    const nav = navigator as BadgeNavigator;
    if (count > 0) await nav.setAppBadge?.(count); else await nav.clearAppBadge?.();
  } catch { /* No badge on this device. */ }
}
