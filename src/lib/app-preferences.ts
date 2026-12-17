import { useSyncExternalStore } from "react";
import { supabase } from "@/integrations/supabase/client";

export type ThemeMode = "dark" | "light" | "system";
export type AudioQuality = "auto" | "data_saver";

/** Appearance and playback choices. The first five also live in the member's saved settings. */
export interface AppPreferences {
  theme: ThemeMode;
  accentColor: string;
  autoplay: boolean;
  crossfadeSeconds: number;
  audioQuality: AudioQuality;
  gapless: boolean;
  rememberPosition: boolean;
  backgroundPlayback: boolean;
  visualizer: boolean;
  saveDataOnMobile: boolean;
}

export const DEFAULT_ACCENT = "#00E6FF";
export const MAX_CROSSFADE_SECONDS = 12;
export const ACCENT_CHOICES = [
  { value: "#00E6FF", label: "Electric Cyan" },
  { value: "#0000FF", label: "Blue" },
  { value: "#004BFF", label: "Royal Blue" },
  { value: "#B8C2D0", label: "Chrome Silver" },
  { value: "#001F66", label: "Deep Blue" },
] as const;

export const DEFAULT_PREFERENCES: AppPreferences = {
  theme: "dark",
  accentColor: DEFAULT_ACCENT,
  autoplay: true,
  crossfadeSeconds: 0,
  audioQuality: "auto",
  gapless: true,
  rememberPosition: false,
  backgroundPlayback: true,
  visualizer: true,
  saveDataOnMobile: false,
};

const HEX = /^#[0-9a-f]{6}$/i;
/** The red the settings table was created with; it was never a Tunevio accent. */
const LEGACY_DEFAULT_ACCENT = "#E50914";

function bool(value: unknown, fallback: boolean): boolean {
  return typeof value === "boolean" ? value : fallback;
}

export function sanitizePreferences(raw: unknown): AppPreferences {
  const r = (raw && typeof raw === "object" ? raw : {}) as Record<string, unknown>;
  const d = DEFAULT_PREFERENCES;
  const theme = r["theme"] === "light" || r["theme"] === "system" ? r["theme"] : "dark";
  const accent = typeof r["accentColor"] === "string" && HEX.test(r["accentColor"]) && r["accentColor"].toUpperCase() !== LEGACY_DEFAULT_ACCENT
    ? r["accentColor"].toUpperCase() : DEFAULT_ACCENT;
  const fade = Number(r["crossfadeSeconds"]);
  return {
    theme,
    accentColor: accent,
    autoplay: bool(r["autoplay"], d.autoplay),
    crossfadeSeconds: Number.isFinite(fade) ? Math.min(MAX_CROSSFADE_SECONDS, Math.max(0, Math.round(fade))) : 0,
    audioQuality: r["audioQuality"] === "data_saver" ? "data_saver" : "auto",
    gapless: bool(r["gapless"], d.gapless),
    rememberPosition: bool(r["rememberPosition"], d.rememberPosition),
    backgroundPlayback: bool(r["backgroundPlayback"], d.backgroundPlayback),
    visualizer: bool(r["visualizer"], d.visualizer),
    saveDataOnMobile: bool(r["saveDataOnMobile"], d.saveDataOnMobile),
  };
}

type SettingsRow = { theme?: string | null; accent_color?: string | null; autoplay?: boolean | null; crossfade_seconds?: number | null; audio_quality?: string | null };

/** The part of the preferences a saved settings row carries. */
export function preferencesFromSettingsRow(row: SettingsRow): Partial<AppPreferences> {
  const clean = sanitizePreferences({
    theme: row.theme, accentColor: row.accent_color, autoplay: row.autoplay,
    crossfadeSeconds: row.crossfade_seconds, audioQuality: row.audio_quality,
  });
  return { theme: clean.theme, accentColor: clean.accentColor, autoplay: clean.autoplay, crossfadeSeconds: clean.crossfadeSeconds, audioQuality: clean.audioQuality };
}

export function settingsRowFromPreferences(p: AppPreferences) {
  return { theme: p.theme, accent_color: p.accentColor, autoplay: p.autoplay, crossfade_seconds: p.crossfadeSeconds, audio_quality: p.audioQuality };
}

// ---- Accent colour ---------------------------------------------------------

type Rgb = [number, number, number];
function toRgb(hex: string): Rgb {
  const n = parseInt(hex.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}
function toHex([r, g, b]: Rgb): string {
  return `#${[r, g, b].map((v) => Math.round(v).toString(16).padStart(2, "0")).join("")}`.toUpperCase();
}
function luminance(rgb: Rgb): number {
  const [r, g, b] = rgb.map((v) => { const c = v / 255; return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; }) as Rgb;
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}
function mix(a: Rgb, b: Rgb, amount: number): Rgb {
  return [0, 1, 2].map((i) => (a[i] ?? 0) + ((b[i] ?? 0) - (a[i] ?? 0)) * amount) as Rgb;
}

/** The chosen accent, nudged so it stays readable on the current background. */
export function readableAccent(hex: string, dark: boolean): string {
  let c = toRgb(HEX.test(hex) ? hex : DEFAULT_ACCENT);
  for (let i = 0; i < 10; i++) {
    const l = luminance(c);
    if (dark ? l >= 0.1 : l <= 0.3) break;
    c = mix(c, dark ? [255, 255, 255] : [0, 0, 0], 0.16);
  }
  return toHex(c);
}

/** CSS variables every accented control reads. */
export function accentVariables(hex: string, dark: boolean): Record<string, string> {
  const color = readableAccent(hex, dark);
  return {
    "--primary": color, "--ring": color, "--blood": color, "--tv-cyan": color,
    "--primary-foreground": luminance(toRgb(color)) > 0.35 ? "#0B0B0B" : "#FFFFFF",
  };
}

// ---- Theme -----------------------------------------------------------------

/** Pages designed only for a dark stage: welcome, account entry, live rooms, Arena, videos and admin. */
export const ALWAYS_DARK_PATHS = "^/$|^/(?:login|signup|forgot-password|reset-password|play|stream|stage|stream-studio|broadcast|go-live|videos|admin)(?:/|$)";
const alwaysDark = new RegExp(ALWAYS_DARK_PATHS);
const APPEARANCE_KEY = "tunevio:appearance";

export function isDarkFor(theme: ThemeMode, pathname: string, systemPrefersLight: boolean): boolean {
  if (alwaysDark.test(pathname)) return true;
  return theme === "dark" || (theme === "system" && !systemPrefersLight);
}

/** Runs before first paint so a saved light theme or accent never flashes the default. */
export const APPEARANCE_BOOT_SCRIPT = `try{var a=JSON.parse(localStorage.getItem('${APPEARANCE_KEY}')||'null');if(a){var d=document.documentElement,l=!new RegExp(${JSON.stringify(ALWAYS_DARK_PATHS)}).test(location.pathname)&&(a.theme==='light'||(a.theme==='system'&&matchMedia('(prefers-color-scheme: light)').matches));if(l)d.classList.add('light');var v=l?a.light:a.dark;for(var k in v)d.style.setProperty(k,v[k])}}catch(e){}`;

export function applyAppearance(prefs: AppPreferences, pathname: string): void {
  if (typeof document === "undefined") return;
  const dark = isDarkFor(prefs.theme, pathname, window.matchMedia?.("(prefers-color-scheme: light)").matches ?? false);
  const root = document.documentElement;
  root.classList.toggle("light", !dark);
  root.style.colorScheme = dark ? "dark" : "light";
  for (const [name, value] of Object.entries(accentVariables(prefs.accentColor, dark))) root.style.setProperty(name, value);
  document.querySelector('meta[name="theme-color"]')?.setAttribute("content", dark ? "#000000" : "#F4F6F9");
}

// ---- Store -----------------------------------------------------------------

let current = DEFAULT_PREFERENCES;
let ownerId: string | null = null;
let loadToken = 0;
let saveTimer: ReturnType<typeof setTimeout> | null = null;
const listeners = new Set<() => void>();
const storageKey = (id: string | null) => `tunevio:prefs:${id ?? "guest"}`;

function notify() { for (const fn of listeners) fn(); }
function readLocal(id: string | null): AppPreferences | null {
  try {
    const raw = localStorage.getItem(storageKey(id));
    return raw ? sanitizePreferences(JSON.parse(raw)) : null;
  } catch { return null; }
}
function writeLocal() {
  try {
    localStorage.setItem(storageKey(ownerId), JSON.stringify(current));
    localStorage.setItem(APPEARANCE_KEY, JSON.stringify({ theme: current.theme, light: accentVariables(current.accentColor, false), dark: accentVariables(current.accentColor, true) }));
  } catch { /* storage full or blocked */ }
}

export function getPreferences(): AppPreferences { return current; }
export function subscribePreferences(fn: () => void): () => void { listeners.add(fn); return () => { listeners.delete(fn); }; }
export function usePreferences(): AppPreferences {
  return useSyncExternalStore(subscribePreferences, getPreferences, () => DEFAULT_PREFERENCES);
}

const SAVED_KEYS: (keyof AppPreferences)[] = ["theme", "accentColor", "autoplay", "crossfadeSeconds", "audioQuality"];

export function setPreferences(patch: Partial<AppPreferences>): void {
  current = sanitizePreferences({ ...current, ...patch });
  writeLocal();
  notify();
  const id = ownerId;
  if (!id || !SAVED_KEYS.some((key) => key in patch)) return;
  if (saveTimer) clearTimeout(saveTimer);
  saveTimer = setTimeout(() => {
    saveTimer = null;
    if (ownerId !== id) return;
    void supabase.from("user_settings").upsert({ user_id: id, ...settingsRowFromPreferences(current) })
      .then(({ error }) => { if (error) console.error("[preferences] save failed", error.message); });
  }, 400);
}

/** Load this device's copy for the member, then their saved settings. */
export async function loadPreferencesFor(userId: string | null): Promise<void> {
  const token = ++loadToken;
  ownerId = userId;
  current = readLocal(userId) ?? readLocal(null) ?? DEFAULT_PREFERENCES;
  writeLocal();
  notify();
  if (!userId) return;
  const { data } = await supabase.from("user_settings").select("theme, accent_color, autoplay, crossfade_seconds, audio_quality").eq("user_id", userId).maybeSingle();
  if (token !== loadToken || !data) return;
  current = sanitizePreferences({ ...current, ...preferencesFromSettingsRow(data) });
  writeLocal();
  notify();
}

// ---- Playback helpers ------------------------------------------------------

type Connection = { saveData?: boolean; type?: string };
function connection(): Connection | undefined {
  return typeof navigator === "undefined" ? undefined : (navigator as Navigator & { connection?: Connection }).connection;
}
/** Only some browsers say whether the device is on mobile data; iPhone and iPad do not. */
export function canDetectMobileData(): boolean { return connection()?.type !== undefined; }

export function isDataSaverActive(prefs: AppPreferences): boolean {
  if (prefs.audioQuality === "data_saver") return true;
  const c = connection();
  return Boolean(c?.saveData) || (prefs.saveDataOnMobile && c?.type === "cellular");
}

/** iPhone and iPad keep volume under system control, so the player cannot fade there. */
export function canControlVolume(): boolean {
  if (typeof Audio === "undefined") return false;
  try { const probe = new Audio(); probe.volume = 0.5; return probe.volume === 0.5; } catch { return false; }
}

const POSITION_KEY = "tunevio:last-position";
export function readLastPosition(trackId: string): number {
  try {
    const saved = JSON.parse(localStorage.getItem(POSITION_KEY) ?? "null") as { trackId?: string; seconds?: number } | null;
    return saved?.trackId === trackId && typeof saved.seconds === "number" && saved.seconds > 0 ? saved.seconds : 0;
  } catch { return 0; }
}
export function saveLastPosition(trackId: string, seconds: number): void {
  try { localStorage.setItem(POSITION_KEY, JSON.stringify({ trackId, seconds: Math.floor(seconds) })); } catch { /* optional */ }
}
export function clearLastPosition(): void {
  try { localStorage.removeItem(POSITION_KEY); } catch { /* optional */ }
}
