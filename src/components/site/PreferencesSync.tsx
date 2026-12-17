import { useEffect } from "react";
import { useRouterState } from "@tanstack/react-router";
import { useAuth } from "@/lib/auth-context";
import { applyAppearance, loadPreferencesFor, usePreferences } from "@/lib/app-preferences";

/** Keeps the saved theme and accent applied to the whole app, for the signed-in member. */
export function PreferencesSync() {
  const { user } = useAuth();
  const userId = user?.id ?? null;
  const prefs = usePreferences();
  const pathname = useRouterState({ select: (s) => s.location.pathname });
  useEffect(() => { void loadPreferencesFor(userId); }, [userId]);
  useEffect(() => {
    applyAppearance(prefs, pathname);
    const media = window.matchMedia?.("(prefers-color-scheme: light)");
    if (!media) return;
    const onChange = () => applyAppearance(prefs, pathname);
    media.addEventListener("change", onChange);
    return () => media.removeEventListener("change", onChange);
  }, [prefs, pathname]);
  return null;
}
