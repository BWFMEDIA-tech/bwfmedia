import { Outlet, Link, createRootRoute, HeadContent, Scripts, useRouterState } from "@tanstack/react-router";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { registerTunevioPwa } from "@/lib/pwa";
import { installHorizontalCardDragging } from "@/lib/horizontal-scroll";
import { installZoomBlocker } from "@/lib/disable-zoom";
import { installNativeAppMode } from "@/lib/native-app";
import { useAuth } from "@/lib/auth-context";
import { showSignedInMobileNavigation } from "@/lib/mobile-navigation";
import { ArtistStatusProvider } from "@/components/artist/ArtistStatusBeacon";
import { canStartDigitalPurchase } from '@/lib/purchase-policy';
import consumptionCss from '@/components/purchases/consumption.css?url';

import appCss from "../styles.css?url";
import { CartProvider } from "@/contexts/CartContext";
import { CartButton, CartDrawer } from "@/components/CartDrawer";
import { SiteHeader } from "@/components/site/SiteHeader";
import { SiteFooter } from "@/components/site/SiteFooter";
import { MobileBottomNav } from "@/components/site/MobileBottomNav";
import { ProfilePhotoGate } from "@/components/profile/ProfilePhotoGate";
import { AssistantLauncher } from "@/components/assistant/AssistantLauncher";
import { showAssistantLauncher } from "@/components/assistant/launcher-visibility";
import { FreestyleChallengePopup } from "@/components/play/FreestyleChallengePopup";
import { BattleChallengePopup } from "@/components/play/BattleChallengePopup";
import { RealtimeHealthBanner } from "@/components/RealtimeHealthBanner";
import { PlayerProvider } from "@/lib/player-context";
import { APPEARANCE_BOOT_SCRIPT } from "@/lib/app-preferences";
import { PreferencesSync } from "@/components/site/PreferencesSync";
import { AppBadgeSync } from "@/components/site/AppBadgeSync";
import { GlobalPlayer } from "@/components/player/GlobalPlayer";
import { VideoSessionProvider } from "@/lib/video-session";
import { VideoMiniPlayer } from "@/components/player/VideoMiniPlayer";
import { MediaSessionSync } from "@/components/player/MediaSessionSync";
import { Toaster } from "@/components/ui/sonner";
import { NativeLaunchReveal, shouldShowLaunchReveal } from "@/components/site/NativeLaunchReveal";

function NotFoundComponent() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-background px-4">
      <div className="max-w-md text-center">
        <h1 className="text-7xl font-bold text-foreground">404</h1>
        <h2 className="mt-4 text-xl font-semibold text-foreground">Page not found</h2>
        <p className="mt-2 text-sm text-muted-foreground">
          The page you're looking for doesn't exist or has been moved.
        </p>
        <div className="mt-6">
          <Link
            to="/home"
            className="inline-flex items-center justify-center rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90"
          >
            Go home
          </Link>
        </div>
      </div>
    </div>
  );
}

export const Route = createRootRoute({
  head: () => ({
    meta: [
      { charSet: "utf-8" },
      { name: "viewport", content: "width=device-width, initial-scale=1, maximum-scale=1, user-scalable=no, viewport-fit=cover, interactive-widget=resizes-content" },
      { name: "theme-color", content: "#000000" },
      { name: "mobile-web-app-capable", content: "yes" },
      { name: "apple-mobile-web-app-capable", content: "yes" },
      { name: "apple-mobile-web-app-status-bar-style", content: "black-translucent" },
      { name: "apple-mobile-web-app-title", content: "Tunevio" },
      { title: "Tunevio | Stream Independent Music & Discover New Artists" },
      { name: "description", content: "Discover independent music on Tunevio. Stream songs, watch music videos, connect with emerging artists, join live music events, and compete in exclusive artist battles." },
      { name: "author", content: "Tunevio" },
      { name: "google-site-verification", content: "pEGgi2NUfeOufyWJEn5ok3E22s1qQCvR_jWgEf0fGe8" },
      { property: "og:title", content: "Tunevio | Stream Independent Music & Discover New Artists" },
      { property: "og:description", content: "Discover independent music on Tunevio. Stream songs, watch music videos, connect with emerging artists, join live music events, and compete in exclusive artist battles." },
      { property: "og:type", content: "website" },
      { property: "og:site_name", content: "Tunevio" },
      { name: "twitter:card", content: "summary_large_image" },
      { name: "twitter:site", content: "@bwfmediatv" },
      { name: "twitter:title", content: "Tunevio | Stream Independent Music & Discover New Artists" },
      { name: "twitter:description", content: "Discover independent music on Tunevio. Stream songs, watch music videos, connect with emerging artists, join live music events, and compete in exclusive artist battles." },
    ],
    scripts: [
      { children: APPEARANCE_BOOT_SCRIPT },
      {
        // Marks the app shell before first paint so the welcome page never flashes inside it.
        children: `try{var w=window;if((w.webkit&&w.webkit.messageHandlers&&w.webkit.messageHandlers.bridge)||w.androidBridge||/TunevioApp/i.test(navigator.userAgent))document.documentElement.classList.add('native-app');if(/^app\./i.test(location.hostname)&&location.pathname==='/'){document.documentElement.classList.add('native-app');location.replace('/home'+location.search)}}catch(e){}`,
      },
      {
        children: `!function(f,b,e,v,n,t,s){if(f.fbq)return;n=f.fbq=function(){n.callMethod?n.callMethod.apply(n,arguments):n.queue.push(arguments)};if(!f._fbq)f._fbq=n;n.push=n;n.loaded=!0;n.version='2.0';n.queue=[];t=b.createElement(e);t.async=!0;t.src=v;s=b.getElementsByTagName(e)[0];s.parentNode.insertBefore(t,s)}(window,document,'script','https://connect.facebook.net/en_US/fbevents.js');fbq('init','1448122316522268');fbq('track','PageView');`,
      },
      {
        type: "application/ld+json",
        children: JSON.stringify({
          "@context": "https://schema.org",
          "@graph": [
            {
              "@type": "Organization",
              "@id": "https://tunevio.com/#organization",
              name: "Tunevio",
              url: "https://tunevio.com",
              logo: "https://tunevio.com/favicon.png",
              sameAs: ["https://youtube.com/@bwfmedia", "https://instagram.com/bwfmediatv"],
            },
            {
              "@type": "WebSite",
              "@id": "https://tunevio.com/#website",
              url: "https://tunevio.com",
              name: "Tunevio",
              publisher: { "@id": "https://tunevio.com/#organization" },
            },
          ],
        }),
      },
    ],
    links: [
      { rel: 'stylesheet', href: consumptionCss },
      {
        rel: "stylesheet",
        href: appCss,
      },
      { rel: "icon", type: "image/png", href: "/favicon.png?v=cyan-music-badge" },
      { rel: "apple-touch-icon", sizes: "180x180", href: "/apple-touch-icon.png?v=blue-note" },
      { rel: "manifest", href: "/manifest.webmanifest" },
      { rel: "preconnect", href: "https://fonts.googleapis.com" },
      { rel: "preconnect", href: "https://fonts.gstatic.com", crossOrigin: "anonymous" },
      {
        rel: "stylesheet",
        href: "https://fonts.googleapis.com/css2?family=Space+Grotesk:wght@400;500;600;700&display=swap",
      },
      {
        rel: "stylesheet",
        href: "https://fonts.googleapis.com/css2?family=Bebas+Neue&family=Barlow:wght@400;500;600;700;800&display=swap",
      },
    ],
  }),
  shellComponent: RootShell,
  component: RootComponent,
  notFoundComponent: NotFoundComponent,
});

function RootShell({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <head>
        <HeadContent />
      </head>
      <body>
        <noscript>
          <img
            height="1"
            width="1"
            style={{ display: "none" }}
            src="https://www.facebook.com/tr?id=1448122316522268&ev=PageView&noscript=1"
            alt=""
          />
        </noscript>
        {children}
        <Scripts />
      </body>
    </html>
  );
}

function RootComponent() {
  useEffect(() => {
    const root = document.documentElement;
    root.dataset['tunevioConsumption'] = String(!canStartDigitalPurchase());
    return () => { delete root.dataset['tunevioConsumption']; };
  }, []);
  useEffect(() => installHorizontalCardDragging(), []);
  useEffect(() => installZoomBlocker(), []);
  const [isNative, setIsNative] = useState<boolean | null>(null);
  useEffect(() => setIsNative(installNativeAppMode()), []);
  useEffect(() => { if (installNativeAppMode()) return; void registerTunevioPwa().catch(() => { /* Installation must never interrupt the website. */ }); }, []);
  const pathname = useRouterState({ select: (s) => s.location.pathname });
  const isAccountEntry = ["/login", "/signup", "/forgot-password", "/reset-password"].includes(pathname);
  const isChrome = !isAccountEntry && pathname !== "/" && !pathname.startsWith("/stream-studio") && !pathname.startsWith("/stream/") && !pathname.startsWith("/stage/") && !pathname.startsWith("/videos") && !pathname.startsWith("/tunevio") && !pathname.startsWith("/admin") && !pathname.startsWith("/artist-dashboard");
  const hidePlayers = pathname.startsWith("/play") || pathname.startsWith("/stream/") || pathname.startsWith("/stage/") || pathname.startsWith("/stream-studio") || pathname.startsWith("/broadcast/") || pathname === "/go-live";
  const auth = useAuth();
  const showBottomNav = showSignedInMobileNavigation(auth);
  const [queryClient] = useState(() => new QueryClient({
    defaultOptions: { queries: { staleTime: 30_000, refetchOnWindowFocus: false } },
  }));
  return (
        <QueryClientProvider client={queryClient}>
      <CartProvider>
        <PlayerProvider>
          <VideoSessionProvider>
          <MediaSessionSync />
          <PreferencesSync />
          <AppBadgeSync />
        <ArtistStatusProvider>
        <RealtimeHealthBanner />
        {isChrome && <SiteHeader />}
        <div
          className={
            (isAccountEntry ? "tunevio-account-entry" : isChrome
              ? "pt-[calc(var(--bwf-banner-h,0px)+env(safe-area-inset-top)+60px)] md:pt-[calc(var(--bwf-banner-h,0px)+env(safe-area-inset-top)+64px)]"
              : "pt-[env(safe-area-inset-top)]") +
            (showBottomNav && !isAccountEntry ? " pb-[calc(env(safe-area-inset-bottom)+64px)]" : "")
          }
        >

          <Outlet />
        </div>
        {isChrome && !isNative && pathname === "/home" && <SiteFooter fullWidth />}
        <CartDrawer />
         <GlobalPlayer hidden={hidePlayers} />
         <VideoMiniPlayer hidden={hidePlayers} />
        {showBottomNav && !isAccountEntry && <MobileBottomNav />}
        {showAssistantLauncher(pathname) && <AssistantLauncher raised={showBottomNav} />}
        <Toaster position="top-center" richColors />
        <ProfilePhotoGate />
         <FreestyleChallengePopup />
         <BattleChallengePopup />
        {shouldShowLaunchReveal(isNative) && <NativeLaunchReveal />}
        </ArtistStatusProvider>
          </VideoSessionProvider>
        </PlayerProvider>
      </CartProvider>
    </QueryClientProvider>
  );
}
