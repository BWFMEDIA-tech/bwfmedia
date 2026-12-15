import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import tunevioLogo from "@/assets/tunevio-icon.png.asset.json";
import { APP_ENTRY_SESSION_TIMEOUT_MS } from "@/lib/app-entry";

/** Mounted once by the native app shell, never by individual pages. */
export function NativeLaunchReveal() {
  const [visible, setVisible] = useState(true);

  useEffect(() => {
    const motion = window.matchMedia("(prefers-reduced-motion: reduce)");
    const dismissForMotion = () => { if (motion.matches) setVisible(false); };
    dismissForMotion();
    const timeout = window.setTimeout(() => setVisible(false), APP_ENTRY_SESSION_TIMEOUT_MS);
    motion.addEventListener("change", dismissForMotion);
    return () => {
      window.clearTimeout(timeout);
      motion.removeEventListener("change", dismissForMotion);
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
      <img src={tunevioLogo.url} width={96} height={96} alt="Tunevio" fetchPriority="high" className="tunevio-launch-logo" onError={() => setVisible(false)} />
    </Button>
  );
}