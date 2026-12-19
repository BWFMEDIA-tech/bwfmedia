import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useEffect, useSyncExternalStore } from "react";
import { supabase } from "@/integrations/supabase/client";
import { LandingPage } from "@/components/tunevio/LandingPage";
import { isNativeApp } from "@/lib/native-app";
import { appEntryDestination, readSignedInWithin } from "@/lib/app-entry";
import { isAppHost } from "@/lib/app-host";
import { accountLoginDestination } from "@/lib/account-access";
import heroRapperPoster from "@/assets/hero-rapper-poster.jpg.asset.json";

const subscribeNative = () => () => {};
const serverNativeSnapshot = () => false;
const onAppPortal = () => isAppHost(window.location.hostname);

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "Tunevio | Stream Independent Music & Discover New Artists" },
      {
        name: "description",
        content:
          "Discover independent music on Tunevio. Stream songs, watch music videos, connect with emerging artists, join live music events, and compete in exclusive artist battles.",
      },
      { property: "og:title", content: "Tunevio | Stream Independent Music & Discover New Artists" },
      {
        property: "og:description",
        content:
          "Discover independent music on Tunevio. Stream songs, watch music videos, connect with emerging artists, join live music events, and compete in exclusive artist battles.",
      },
      { property: "og:type", content: "website" },
      { property: "og:url", content: "https://tunevio.com/" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
    links: [
      { rel: "canonical", href: "https://tunevio.com/" },
      // The hero poster is the largest thing on the welcome page, so fetch it first.
      { rel: "preload", as: "image", href: heroRapperPoster.url, fetchPriority: "high" },
    ],
  }),
  component: Index,
});

function Index() {
  const nav = useNavigate();
  const native = useSyncExternalStore(subscribeNative, isNativeApp, serverNativeSnapshot);

  const portal = useSyncExternalStore(subscribeNative, onAppPortal, serverNativeSnapshot);

  // Native visitors skip the welcome page. The public website never forces Sign In.
  useEffect(() => {
    let cancelled = false;
    const readSignedIn = () => readSignedInWithin(async () => !!(await supabase.auth.getSession()).data.session);
    if (onAppPortal()) {
      // App portal: members go to their dashboard, everyone else to Sign In.
      // Full page loads so the opening-screen marker never carries into the app.
      void readSignedIn().then(async (signedIn) => {
        if (cancelled) return;
        if (!signedIn) return window.location.replace("/login" + window.location.search);
        let roles: string[] = [];
        try {
          const { data: auth } = await supabase.auth.getSession();
          const userId = auth.session?.user.id;
          if (userId) {
            const { data } = await supabase.from("user_roles").select("role").eq("user_id", userId);
            roles = (data ?? []).map((r) => r.role);
          }
        } catch { /* Role lookup is navigation only; Home is the safe default. */ }
        if (!cancelled) window.location.replace(accountLoginDestination(roles));
      });
      return () => { cancelled = true; };
    }
    // A slow or failed session read counts as signed out so launch never stalls.
    void readSignedIn().then((signedIn) => {
      if (cancelled) return;
      const destination = appEntryDestination(isNativeApp(), signedIn);
      if (destination) nav({ to: destination, replace: true });
    });
    return () => {
      cancelled = true;
    };
  }, [nav]);

  return native || portal ? <NativeOpening /> : <LandingPage />;
}

/** The shell owns the single visible logo while this route resolves the session. */
function NativeOpening() {
  return (
    <main
      role="status"
      aria-live="polite"
      className="flex min-h-dvh flex-col items-center justify-center gap-5 bg-background px-6 text-center text-foreground"
    >
      <p className="sr-only">Opening Tunevio…</p>
    </main>
  );
}
