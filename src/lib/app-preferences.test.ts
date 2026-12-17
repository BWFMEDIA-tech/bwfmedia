import { describe, expect, it } from "vitest";
import { DEFAULT_ACCENT, accentVariables, isDarkFor, isDataSaverActive, preferencesFromSettingsRow, readableAccent, sanitizePreferences, settingsRowFromPreferences, DEFAULT_PREFERENCES } from "./app-preferences";

describe("theme choice", () => {
  it("Light turns the app light, Dark keeps it dark", () => {
    expect(isDarkFor("light", "/home", false)).toBe(false);
    expect(isDarkFor("dark", "/home", true)).toBe(true);
  });
  it("System follows the device", () => {
    expect(isDarkFor("system", "/library", true)).toBe(false);
    expect(isDarkFor("system", "/library", false)).toBe(true);
  });
  it("live rooms, videos, Arena and sign-in stay dark in Light", () => {
    for (const path of ["/", "/login", "/videos/abc", "/play", "/stream/1", "/stream-studio", "/go-live", "/admin/users"]) expect(isDarkFor("light", path, true)).toBe(true);
    expect(isDarkFor("light", "/playlists", true)).toBe(false);
  });
});

describe("accent color", () => {
  it("keeps Electric Cyan as chosen on dark", () => {
    expect(readableAccent("#00E6FF", true)).toBe("#00E6FF");
    expect(accentVariables("#00E6FF", true)["--primary-foreground"]).toBe("#0B0B0B");
  });
  it("lightens Deep Blue on dark and darkens cyan on light so both stay readable", () => {
    expect(readableAccent("#001F66", true)).not.toBe("#001F66");
    expect(readableAccent("#00E6FF", false)).not.toBe("#00E6FF");
    expect(accentVariables("#001F66", false)["--primary-foreground"]).toBe("#FFFFFF");
  });
});

describe("saved settings", () => {
  it("accepts a custom accent and rejects anything that is not a color", () => {
    expect(sanitizePreferences({ accentColor: "#12ab34" }).accentColor).toBe("#12AB34");
    expect(sanitizePreferences({ accentColor: "red; x" }).accentColor).toBe(DEFAULT_ACCENT);
  });
  it("limits crossfade to 0-12 seconds", () => {
    expect(sanitizePreferences({ crossfadeSeconds: 40 }).crossfadeSeconds).toBe(12);
    expect(sanitizePreferences({ crossfadeSeconds: -3 }).crossfadeSeconds).toBe(0);
  });
  it("reads older saved quality values as Automatic and never keeps the old red default", () => {
    const fromRow = preferencesFromSettingsRow({ theme: "light", accent_color: "#E50914", autoplay: false, crossfade_seconds: 4, audio_quality: "very_high" });
    expect(fromRow).toEqual({ theme: "light", accentColor: DEFAULT_ACCENT, autoplay: false, crossfadeSeconds: 4, audioQuality: "auto" });
  });
  it("saves Data Saver and the theme back", () => {
    expect(settingsRowFromPreferences({ ...DEFAULT_PREFERENCES, theme: "system", audioQuality: "data_saver" })).toMatchObject({ theme: "system", audio_quality: "data_saver" });
    expect(isDataSaverActive({ ...DEFAULT_PREFERENCES, audioQuality: "data_saver" })).toBe(true);
    expect(isDataSaverActive(DEFAULT_PREFERENCES)).toBe(false);
  });
});
