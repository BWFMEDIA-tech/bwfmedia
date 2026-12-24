import { useEffect } from "react";
import { useUnreadCount } from "@/components/UnreadBadge";
import { useAuth } from "@/lib/auth-context";
import { setAppIconBadge } from "@/lib/app-badge";
import { isNativeIphonePush, listenNativePushTap, nativePushPermission, registerNativePush, savedNativeDeviceId } from "@/lib/native-push";
import { refreshNativePushDevice } from "@/lib/native-push.functions";
import { useServerFn } from "@tanstack/react-start";
import { supabase } from "@/integrations/supabase/client";

/** Keeps the app icon number equal to the bell's unread total. Renders nothing. */
export function AppBadgeSync() {
  const { user, loading } = useAuth();
  const count = useUnreadCount("notifications");
  const signedIn = Boolean(user);
  const saveDevice = useServerFn(refreshNativePushDevice);
  useEffect(() => {
    if (!user || !isNativeIphonePush()) return;
    const deviceId = savedNativeDeviceId(user.id);
    if (!deviceId) return;
    let disposed = false;
    void (async () => {
      const { data: device } = await supabase.from("native_push_devices").select("enabled").eq("id", deviceId).eq("user_id", user.id).maybeSingle();
      if (disposed || !device?.enabled || await nativePushPermission() !== "granted") return;
      const token = await registerNativePush(false);
      if (!disposed) await saveDevice({ data: { token, deviceId } });
    })().catch(() => {});
    return () => { disposed = true; };
  }, [user?.id, saveDevice]);
  useEffect(() => {
    if (!isNativeIphonePush()) return;
    let disposed = false;
    let remove: (() => Promise<void>) | undefined;
    void listenNativePushTap().then(handle => {
      if (disposed) void handle.remove(); else remove = () => handle.remove();
    }).catch(() => {});
    return () => { disposed = true; void remove?.(); };
  }, []);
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
