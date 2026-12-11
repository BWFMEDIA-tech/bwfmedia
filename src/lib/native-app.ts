/** True when running inside the Tunevio iPhone/Android app shell (Capacitor). */
export function isNativeApp(): boolean {
  if (typeof window === "undefined") return false;
  const w = window as unknown as {
    Capacitor?: { isNativePlatform?: () => boolean };
    webkit?: { messageHandlers?: { bridge?: unknown } };
    androidBridge?: unknown;
  };
  if (w.Capacitor?.isNativePlatform?.()) return true;
  // Checked directly so detection works on the first render, before Capacitor loads.
  if (w.webkit?.messageHandlers?.bridge || w.androidBridge) return true;
  return typeof navigator !== "undefined" && /TunevioApp/i.test(navigator.userAgent);
}

/** Marks <html> so styles can drop web-only chrome inside the app. */
export function installNativeAppMode(): boolean {
  const native = isNativeApp();
  if (native) document.documentElement.classList.add("native-app");
  return native;
}
