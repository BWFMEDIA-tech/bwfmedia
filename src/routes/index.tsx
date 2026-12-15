import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useEffect, useSyncExternalStore } from "react";
import { supabase } from "@/integrations/supabase/client";
import { LandingPage } from "@/components/tunevio/LandingPage";
import { isNativeApp } from "@/lib/native-app";
import { appEntryDestination, readSignedInWithin } from "@/lib/app-entry";
import tunevioLogo from "@/assets/tunevio-icon.png.asset.json";
import { isAppHost } from "@/lib/app-host";

const subscribeNative = () => () => {};
const serverNativeSnapshot = () => false;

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
    links: [{ rel: "canonical", href: "https://tunevio.com/" }],
  }),
  component: Index,
});

function Index() {
  const nav = useNavigate();
  const native = useSyncExternalStore(subscribeNative, isNativeApp, serverNativeSnapshot);

  // Native visitors skip the welcome page. Website account routing stays intact.
  useEffect(() => {
    let cancelled = false;
    if (isAppHost(window.location.hostname)) {
      nav({ to: "/home", replace: true });
      return;
    }
    // A slow or failed session read counts as signed out so launch never stalls.
    void readSignedInWithin(async () => !!(await supabase.auth.getSession()).data.session).then((signedIn) => {
      if (cancelled) return;
      if (signedIn) {
        nav({ to: "/home", replace: true });
        return;
      }
      let hasAccount = false;
      try {
        hasAccount = window.localStorage.getItem("tunevio:has-account") === "1";
      } catch {
        hasAccount = false;
      }
      const destination = appEntryDestination(isNativeApp(), false, hasAccount);
      if (destination) nav({ to: destination, replace: true });
    });
    return () => {
      cancelled = true;
    };
  }, [nav]);

  return native ? <NativeOpening /> : <LandingPage />;
}

/** Shown in the app while the saved session is read, so launch is never an empty screen. */
function NativeOpening() {
  return (
    <main
      role="status"
      aria-live="polite"
      className="flex min-h-dvh flex-col items-center justify-center gap-5 bg-background px-6 text-center text-foreground"
    >
      <img src={tunevioLogo.url} width={96} height={96} alt="Tunevio" className="size-24 object-contain" />
      <span className="size-6 animate-spin rounded-full border-2 border-muted border-t-primary motion-reduce:animate-none" aria-hidden="true" />
      <p className="text-sm text-muted-foreground">Opening Tunevio…</p>
    </main>
  );
}
