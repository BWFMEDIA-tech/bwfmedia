import { useEffect, useState } from "react";
import type { Session, User } from "@supabase/supabase-js";
import { supabase } from "@/integrations/supabase/client";
import { hydrateAccountSession } from "@/lib/account-access";

export type AppRole = "admin" | "manager" | "host" | "artist" | "moderator" | "member";

export interface AuthState {
  loading: boolean;
  rolesLoading: boolean;
  session: Session | null;
  user: User | null;
  displayName: string;
  avatarUrl: string | null;
  roles: AppRole[];
  isAuthenticated: boolean;
  signOut: () => Promise<void>;
}

type SavedProfile = { display_name: string | null; avatar_url: string | null };
const profileKey = (uid: string) => `tunevio:profile:${uid}`;
function readSavedProfile(uid: string): SavedProfile | null {
  try {
    const raw = window.localStorage.getItem(profileKey(uid));
    const value = raw ? JSON.parse(raw) : null;
    return value && typeof value === "object" ? { display_name: value.display_name ?? null, avatar_url: value.avatar_url ?? null } : null;
  } catch { return null; }
}
function saveProfile(uid: string, profile: SavedProfile) {
  try { window.localStorage.setItem(profileKey(uid), JSON.stringify({ display_name: profile.display_name, avatar_url: profile.avatar_url })); } catch { /* storage blocked */ }
}

export function useAuth(): AuthState {
  const [session, setSession] = useState<Session | null>(null);
  const [loading, setLoading] = useState(true);
  const [roles, setRoles] = useState<AppRole[]>([]);
  const [rolesLoading, setRolesLoading] = useState(true);
  const [profile, setProfile] = useState<{ display_name: string | null; avatar_url: string | null } | null>(null);
  const [profileVersion, setProfileVersion] = useState(0);
  useEffect(() => {
    const refresh = () => setProfileVersion((v) => v + 1);
    window.addEventListener("tunevio:profile-updated", refresh);
    return () => window.removeEventListener("tunevio:profile-updated", refresh);
  }, []);

  useEffect(() => {
    const apply = (s: Session | null) => {
      setSession(s);
      setLoading(false);
      if (!s) {
        setRoles([]);
        setProfile(null);
        setRolesLoading(false);
      }
    };
    const hydration = hydrateAccountSession(async () => {
      const { data, error } = await supabase.auth.getSession();
      if (error) throw error;
      return data.session;
    }, apply, () => apply(null));
    const { data: { subscription } } = supabase.auth.onAuthStateChange((_e, s) => hydration.onEvent(s));
    return () => { hydration.dispose(); subscription.unsubscribe(); };
  }, []);

  useEffect(() => {
    if (!session?.user) return;
    const uid = session.user.id;
    // Show the name and photo saved on this device right away; the fresh copy replaces it below.
    setProfile(readSavedProfile(uid));
    setRolesLoading(true);
    let cancelled = false;
    const MAX_ATTEMPTS = 5;

    const fetchRoles = async () => {
      let lastRoles: AppRole[] = [];
      for (let attempt = 1; attempt <= MAX_ATTEMPTS; attempt++) {
        if (cancelled) return;
        const [rolesRes, profileRes] = await Promise.all([
          supabase.from("user_roles").select("role").eq("user_id", uid),
          supabase.from("profiles").select("display_name, avatar_url").eq("id", uid).maybeSingle(),
        ]);
        if (cancelled) return;

        if (profileRes.data) { setProfile(profileRes.data as any); saveProfile(uid, profileRes.data as any); }

        if (!rolesRes.error && rolesRes.data) {
          lastRoles = rolesRes.data.map((r: any) => r.role as AppRole);
          if (lastRoles.length > 0 || attempt === MAX_ATTEMPTS) {
            setRoles(lastRoles);
            setRolesLoading(false);
            return;
          }
        } else if (attempt === MAX_ATTEMPTS) {
          console.warn("[auth] role fetch failed after retries", rolesRes.error);
          setRoles(lastRoles);
          setRolesLoading(false);
          return;
        }

        // exponential backoff: 150, 300, 600, 1200ms
        const delay = 150 * 2 ** (attempt - 1);
        await new Promise((r) => setTimeout(r, delay));
      }
    };

    void fetchRoles();
    return () => {
      cancelled = true;
    };
  }, [session?.user?.id, profileVersion]);

  const user = session?.user ?? null;
  return {
    loading,
    rolesLoading,
    session,
    user,
    displayName: profile?.display_name || user?.email?.split("@")[0] || "Guest",
    avatarUrl: profile?.avatar_url ?? null,
    roles,
    isAuthenticated: !!user,
    signOut: async () => {
      // Shared devices must stop receiving the previous account's private alerts.
      const { isNativeIphonePush, registerNativePush, nativePushPermission, savedNativeDeviceId, forgetNativeDevice } = await import("./native-push");
      if (isNativeIphonePush()) {
        try {
          const deviceId = user ? savedNativeDeviceId(user.id) : null;
          if (deviceId) {
            const { error } = await supabase.from("native_push_devices").delete().eq("id", deviceId).eq("user_id", user?.id ?? "");
            if (error) throw new Error("Couldn't disconnect this iPhone's notifications.");
          } else if (await nativePushPermission() === "granted") {
            const token = await registerNativePush(false);
            const { error } = await supabase.from("native_push_devices").delete().eq("token", token.toLowerCase()).eq("user_id", user?.id ?? "");
            if (error) throw new Error("Couldn't disconnect this iPhone's notifications.");
          }
        } finally {
          const { PushNotifications } = await import("@capacitor/push-notifications");
          await PushNotifications.unregister().catch(() => {});
        }
        if (user) forgetNativeDevice(user.id);
      }
      try {
        if ("serviceWorker" in navigator) {
          const registration = await Promise.race([
            navigator.serviceWorker.getRegistration("/push/"),
            new Promise<undefined>((r) => setTimeout(() => r(undefined), 2000)),
          ]);
          const subscription = await registration?.pushManager.getSubscription();
          if (subscription) {
            await supabase.from("web_push_subscriptions").delete().eq("endpoint", subscription.endpoint).eq("user_id", user?.id ?? "");
            await subscription.unsubscribe();
          }
        }
      } catch (e) {
        console.warn("Push cleanup failed during sign-out", e);
      }
      try { if (user) window.localStorage.removeItem(profileKey(user.id)); } catch { /* storage blocked */ }
      await supabase.auth.signOut();
    },
  };
}