import { useEffect, useRef, useState } from "react";
import introAsset from "@/assets/videos/tunevio-logo-intro.mp4.asset.json";
import logoAsset from "@/assets/tunevio-icon.png.asset.json";
import { enableIntroAudio, playIntroWithFallback } from "@/lib/intro-audio";

/**
 * Site intro: plays the video with its uploaded soundtrack once per session,
 * attempting audible autoplay with no sound step.
 * A tap enables blocked mobile sound without restarting; video end and a fail-safe
 * timer removes the splash if playback stalls.
 */
const SESSION_KEY = "tunevio:intro-played";

export function IntroSplash() {
  // Cover the first server-rendered frame, not only the hydrated page.
  const [show, setShow] = useState(true);
  const [sessionChecked, setSessionChecked] = useState(false);
  const [playing, setPlaying] = useState(false);
  const videoRef = useRef<HTMLVideoElement>(null);
  const soundRequested = useRef(false);
  const logoHoldRef = useRef<number | undefined>(undefined);

  useEffect(() => {
    try {
      if (sessionStorage.getItem(SESSION_KEY)) {
        setShow(false);
        return;
      }
      sessionStorage.setItem(SESSION_KEY, "1");
    } catch {
      // Storage unavailable (private mode) — still show the intro once.
    } finally {
      setSessionChecked(true);
    }
  }, []);

  useEffect(() => {
    if (!show || !sessionChecked) return;
    const video = videoRef.current;
    if (!video) return;
    // Hold the static logo first so it reads as a deliberate beat, then
    // start the video. Try with sound first; if the browser blocks
    // unmuted autoplay, keep playing muted instead of trapping the user.
    const startVideo = () => {
      if (soundRequested.current) return;
      void playIntroWithFallback(video, () => !soundRequested.current).then((started) => {
        if (!started) setShow(false);
      });
    };
    logoHoldRef.current = window.setTimeout(startVideo, 2400);
    // Fail-safe: never leave the splash up longer than the clip can be.
    const failSafe = window.setTimeout(() => setShow(false), 14000);
    return () => {
      window.clearTimeout(logoHoldRef.current);
      window.clearTimeout(failSafe);
    };
  }, [show, sessionChecked]);

  if (!show) return null;

  const dismiss = () => setShow(false);
  const unlockSound = () => {
    const video = videoRef.current;
    if (!video) return;
    soundRequested.current = true;
    window.clearTimeout(logoHoldRef.current);
    void enableIntroAudio(video).then((enabled) => {
      if (!enabled) soundRequested.current = false;
    });
  };

  return (
    <div
      className="tunevio-intro fixed inset-0 z-[100] bg-background"
      role="dialog"
      aria-label="Tunevio intro"
      onClick={unlockSound}
    >
      <div className="tunevio-intro-reveal absolute inset-0 flex items-center justify-center" data-playing={playing}>
        <div className="tunevio-intro-mark">
          <span className="tunevio-intro-pulse" aria-hidden="true" />
          <span className="tunevio-intro-pulse tunevio-intro-pulse-delayed" aria-hidden="true" />
          <div className="tunevio-intro-logo">
            <img src={logoAsset.url} alt="Tunevio" className="h-full w-full object-contain" fetchPriority="high" />
            <span className="tunevio-intro-sweep" aria-hidden="true" />
          </div>
        </div>
      </div>
      <video
        ref={videoRef}
        src={introAsset.url}
        className={`tunevio-intro-video relative h-full w-full object-contain ${playing ? "opacity-100" : "opacity-0"}`}
        preload="auto"
        playsInline
        onPlaying={() => setPlaying(true)}
        onEnded={dismiss}
        onError={dismiss}
      />
    </div>
  );
}
