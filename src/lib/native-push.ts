import { Capacitor } from "@capacitor/core";
import { pushLink } from "./web-push";

export function isNativeIphonePush() {
  return Capacitor.isNativePlatform() && Capacitor.getPlatform() === "ios";
}

// Non-secret row identity only; never persist the APNs device token here.
export function savedNativeDeviceId(userId: string): string | null {
  try { return localStorage.getItem(`tunevio:native-push:${userId}`); } catch { return null; }
}
export function rememberNativeDevice(userId: string, deviceId: string) {
  try { localStorage.setItem(`tunevio:native-push:${userId}`, deviceId); } catch { /* Storage blocked. */ }
}
export function forgetNativeDevice(userId: string) {
  try { localStorage.removeItem(`tunevio:native-push:${userId}`); } catch { /* Storage blocked. */ }
}

export async function nativePushPermission() {
  if (!isNativeIphonePush()) return "unsupported";
  try {
    const { PushNotifications } = await import("@capacitor/push-notifications");
    return (await PushNotifications.checkPermissions()).receive;
  } catch { return "unsupported"; }
}

/** Only the Settings opt-in is allowed to request permission. */
export async function registerNativePush(requestPermission: boolean): Promise<string> {
  const { PushNotifications } = await import("@capacitor/push-notifications");
  const permission = requestPermission ? await PushNotifications.requestPermissions() : await PushNotifications.checkPermissions();
  if (permission.receive !== "granted") throw new Error("Allow notifications in iPhone Settings for Tunevio.");
  return new Promise((resolve, reject) => {
    let settled = false;
    const handles: Array<{ remove: () => Promise<void> }> = [];
    const finish = (token?: string) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      for (const handle of handles) void handle.remove();
      if (token) resolve(token); else reject(new Error("iPhone notification registration failed. A new TestFlight build with Push Notifications enabled is required."));
    };
    const timer = setTimeout(() => finish(), 15000);
    const attach = async () => {
      for (const handle of [
        await PushNotifications.addListener("registration", data => finish(data.value)),
        await PushNotifications.addListener("registrationError", () => finish()),
      ]) {
        if (settled) void handle.remove(); else handles.push(handle);
      }
      if (!settled) await PushNotifications.register();
    };
    void attach().catch(() => finish());
  });
}

export async function listenNativePushTap() {
  const { PushNotifications } = await import("@capacitor/push-notifications");
  return PushNotifications.addListener("pushNotificationActionPerformed", event => {
    const link: unknown = event.notification.data?.["link"];
    window.location.assign(pushLink(typeof link === "string" ? link : null));
  });
}