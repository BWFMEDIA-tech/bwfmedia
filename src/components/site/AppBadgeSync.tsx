import { useEffect } from "react";
import { useUnreadCount } from "@/components/UnreadBadge";
import { useAuth } from "@/lib/auth-context";
import { setAppIconBadge } from "@/lib/app-badge";

/** Keeps the app icon number equal to the bell's unread total. Renders nothing. */
export function AppBadgeSync() {
  const { user, loading } = useAuth();
  const count = useUnreadCount("notifications");
  const signedIn = Boolean(user);
  useEffect(() => {
    if (loading) return;
    const apply = () => { void setAppIconBadge(signedIn ? count : 0); };
    apply();
    // Settings fires this right after the member allows the icon number.
    window.addEventListener("tunevio:app-badge", apply);
    return () => window.removeEventListener("tunevio:app-badge", apply);
  }, [count, signedIn, loading]);
  return null;
}
