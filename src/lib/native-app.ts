/** True when running inside the Tunevio iPhone/Android app shell (Capacitor). */
export function isNativeApp(): boolean {
  if (typeof window === "undefined") return false;
  const cap = (window as unknown as { Capacitor?: { isNativePlatform?: () => boolean } }).Capacitor;
  return Boolean(cap?.isNativePlatform?.());
}

/** Marks <html> so styles can drop web-only chrome inside the app. */
export function installNativeAppMode(): boolean {
  const native = isNativeApp();
  if (native) document.documentElement.classList.add("native-app");
  return native;
}
