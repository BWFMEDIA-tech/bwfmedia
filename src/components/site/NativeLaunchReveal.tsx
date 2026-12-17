import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import tunevioLogo from "@/assets/tunevio-opening-logo.png.asset.json";
import { APP_ENTRY_SESSION_TIMEOUT_MS } from "@/lib/app-entry";

/** Only the installed app shows the intro; website visitors see the page at first paint. */
export function shouldShowLaunchReveal(native: boolean | null): boolean {
  return native === true;
}

/** Mounted once through the root shell for the installed app. */
export function NativeLaunchReveal() {
  const [visible, setVisible] = useState(true);

  useEffect(() => {
    const timeout = window.setTimeout(() => setVisible(false), APP_ENTRY_SESSION_TIMEOUT_MS);
    return () => {
      window.clearTimeout(timeout);
    };
  }, []);

  if (!visible) return null;
  return (
    <Button
      variant="ghost"
      className="tunevio-launch-reveal"
      aria-label="Dismiss Tunevio intro"
      onClick={() => setVisible(false)}
      onKeyDown={(event) => { if (event.key === "Escape") setVisible(false); }}
    >
      <img src={tunevioLogo.url} width={96} height={96} alt="Tunevio" fetchPriority="high" loading="eager" className="tunevio-launch-logo" onError={() => setVisible(false)} />
    </Button>
  );
}