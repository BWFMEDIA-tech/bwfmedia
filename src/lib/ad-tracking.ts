import { permitsOrdinaryAds, updateGoogleAdConsent } from "@/lib/ad-consent";
import { artistSignupEventId } from "@/lib/ad-permission";
import { reportArtistSignupToMeta } from "@/lib/ad-tracking.functions";
import { isNativeApp } from "@/lib/native-app";

const META_PIXEL_ID = "1985666725739798";
const GOOGLE_ADS_ID = "AW-18666225228";
const GOOGLE_ARTIST_SIGNUP = "AW-18666225228/AqywCKDpz9gdEMz838RF";

type Fbq = ((...args: unknown[]) => void) & {
  callMethod?: (...args: unknown[]) => void;
  queue: unknown[][];
  push: Fbq;
  loaded: boolean;
  version: string;
};

declare global {
  interface Window {
    fbq?: Fbq;
    _fbq?: Fbq;
  }
}

/** Ad tags run on the website only, never inside the iPhone or Android app. */
async function adsAllowed(): Promise<boolean> {
  if (typeof window === "undefined" || isNativeApp()) return false;
  if ("globalPrivacyControl" in navigator && navigator.globalPrivacyControl === true) return false;
  return permitsOrdinaryAds();
}

function loadMetaPixel() {
  if (window.fbq) return;
  const fbq = function (...args: unknown[]) {
    if (fbq.callMethod) fbq.callMethod.apply(fbq, args);
    else fbq.queue.push(args);
  } as Fbq;
  fbq.push = fbq;
  fbq.loaded = true;
  fbq.version = "2.0";
  fbq.queue = [];
  window.fbq = fbq;
  if (!window._fbq) window._fbq = fbq;
  const script = document.createElement("script");
  script.async = true;
  script.src = "https://connect.facebook.net/en_US/fbevents.js";
  document.head.appendChild(script);
  fbq("init", META_PIXEL_ID, {}, { agent: "lovable" });
  fbq("track", "PageView");
}

function loadGoogleAds() {
  window.dataLayer = window.dataLayer || [];
  window.gtag =
    window.gtag ||
    function () {
      // eslint-disable-next-line prefer-rest-params -- Google's tag silently ignores anything but `arguments`
      window.dataLayer.push(arguments);
    };
  updateGoogleAdConsent("granted");
  if (document.querySelector("script[data-google-ads]")) return;
  window.gtag("set", "developer_id.dZjgwMW", true);
  window.gtag("js", new Date());
  window.gtag("config", GOOGLE_ADS_ID);
  const script = document.createElement("script");
  script.src = "https://www.googletagmanager.com/gtag/js?id=" + encodeURIComponent(GOOGLE_ADS_ID);
  script.async = true;
  script.dataset["googleAds"] = "";
  document.head.appendChild(script);
}

/** Loads the Meta and Google ad tags, only for visitors the permission rule allows. */
export async function installAdTags(): Promise<boolean> {
  try {
    if (!(await adsAllowed())) return false;
    loadMetaPixel();
    loadGoogleAds();
    return true;
  } catch {
    return false;
  }
}

function cookie(name: string): string | undefined {
  const match = document.cookie.match(new RegExp(`(?:^|; )${name}=([^;]+)`));
  return match?.[1] ? decodeURIComponent(match[1]) : undefined;
}

/** Reports one newly created artist account to both ad platforms. Never blocks or fails sign-up. */
export async function reportArtistSignup(userId: string): Promise<void> {
  try {
    if (!(await installAdTags())) return;
    const eventId = artistSignupEventId(userId);
    const sentKey = `tunevio:ad-reported:${eventId}`;
    try {
      if (window.sessionStorage.getItem(sentKey)) return;
      window.sessionStorage.setItem(sentKey, "1");
    } catch {
      // Storage unavailable: the shared event ID still keeps the platforms from double counting.
    }
    window.fbq?.("track", "CompleteRegistration", {}, { eventID: eventId });
    window.gtag?.("event", "conversion", { send_to: GOOGLE_ARTIST_SIGNUP });
    const fbp = cookie("_fbp");
    const fbc = cookie("_fbc");
    await reportArtistSignupToMeta({
      data: {
        userId,
        eventSourceUrl: window.location.origin + window.location.pathname,
        ...(fbp ? { fbp } : {}),
        ...(fbc ? { fbc } : {}),
      },
    });
  } catch {
    /* ad measurement is optional */
  }
}
