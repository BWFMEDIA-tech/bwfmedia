import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { signVideoPath } from "@/lib/video-urls";
import { usePlayer } from "@/lib/player-context";

export type SessionVideo = { id: string; title: string; storagePath: string; thumbnailPath: string | null };
export type VideoHost = { container: HTMLElement; priority: number };

/** The page player (priority 1) wins over the mini player (priority 0); newest wins a tie. */
export function pickVideoHost(hosts: VideoHost[]): VideoHost | null {
  return [...hosts].reverse().filter((host) => host.container.isConnected !== false).sort((a, b) => b.priority - a.priority)[0] ?? null;
}

type VideoSessionApi = {
  current: SessionVideo | null;
  loading: boolean;
  error: string;
  playing: boolean;
  /** True while the full video page is showing the video. */
  expanded: boolean;
  open: (video: SessionVideo) => void;
  mount: (container: HTMLElement, priority: number) => () => void;
  toggle: () => void;
  minimize: () => void;
  close: () => void;
  retry: () => void;
  /** The shared element, for hosts that show its time or seek it. */
  video: () => HTMLVideoElement;
};

const LOAD_ERROR = "This video could not load. Please try again.";
const VideoSessionContext = createContext<VideoSessionApi | null>(null);

/**
 * Owns the one uploaded-video element. The video page and the mini player are
 * only hosts for it, so switching between them never reloads or restarts it.
 * It never touches the music queue; it only pauses music while a video plays.
 */
export function VideoSessionProvider({ children }: { children: ReactNode }) {
  const player = usePlayer();
  const pauseMusic = useRef(player.pause);
  pauseMusic.current = player.pause;
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const hostsRef = useRef<VideoHost[]>([]);
  const currentRef = useRef<SessionVideo | null>(null);
  const pinnedRef = useRef(false);
  const requestRef = useRef(0);
  const [current, setCurrent] = useState<SessionVideo | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [playing, setPlaying] = useState(false);
  const [expanded, setExpanded] = useState(false);

  const element = useCallback(() => {
    if (videoRef.current) return videoRef.current;
    const video = document.createElement("video");
    video.playsInline = true;
    video.setAttribute("playsinline", "");
    video.preload = "metadata";
    video.className = "h-full w-full bg-background object-contain";
    video.addEventListener("play", () => { pauseMusic.current(); setPlaying(true); });
    video.addEventListener("pause", () => setPlaying(false));
    video.addEventListener("ended", () => setPlaying(false));
    video.addEventListener("error", () => { if (video.getAttribute("src")) setError("Video unavailable. Please try again."); });
    video.addEventListener("loadeddata", () => setError(""));
    videoRef.current = video;
    return video;
  }, []);

  const attach = useCallback(() => {
    const host = pickVideoHost(hostsRef.current);
    const video = element();
    if (host) {
      if (video.parentElement !== host.container) {
        const wasPlaying = !video.paused;
        host.container.appendChild(video);
        if (wasPlaying && video.paused) void video.play().catch(() => undefined);
      }
      video.controls = host.priority > 0;
    }
    setExpanded(!!host && host.priority > 0);
  }, [element]);

  const load = useCallback((target: SessionVideo) => {
    const token = ++requestRef.current;
    const video = element();
    video.pause();
    video.removeAttribute("src");
    video.removeAttribute("poster");
    video.load();
    video.setAttribute("aria-label", target.title);
    setLoading(true);
    setError("");
    void Promise.all([signVideoPath(target.storagePath), signVideoPath(target.thumbnailPath)]).then(([url, image]) => {
      if (token !== requestRef.current) return;
      setLoading(false);
      if (!url) { setError(LOAD_ERROR); return; }
      if (image) video.poster = image;
      video.src = url;
    }).catch(() => {
      if (token !== requestRef.current) return;
      setLoading(false);
      setError(LOAD_ERROR);
    });
  }, [element]);

  const open = useCallback((target: SessionVideo) => {
    pinnedRef.current = false;
    // Same video: keep the running playback exactly where it is.
    if (currentRef.current?.id === target.id) return;
    currentRef.current = target;
    setCurrent(target);
    load(target);
  }, [load]);

  const close = useCallback(() => {
    requestRef.current += 1;
    pinnedRef.current = false;
    currentRef.current = null;
    const video = videoRef.current;
    if (video) {
      video.pause();
      video.removeAttribute("src");
      video.removeAttribute("poster");
      video.load();
    }
    setCurrent(null);
    setLoading(false);
    setError("");
    setPlaying(false);
  }, []);

  const mount = useCallback((container: HTMLElement, priority: number) => {
    hostsRef.current = [...hostsRef.current.filter((host) => host.container !== container), { container, priority }];
    attach();
    return () => {
      hostsRef.current = hostsRef.current.filter((host) => host.container !== container);
      attach();
      if (priority <= 0) return;
      // Leaving the video page keeps a playing (or minimized) video in the mini player;
      // a video that was simply left paused is released.
      setTimeout(() => {
        const stillOnPage = hostsRef.current.some((host) => host.priority > 0);
        if (!stillOnPage && !pinnedRef.current && videoRef.current?.paused !== false) close();
      }, 0);
    };
  }, [attach, close]);

  const toggle = useCallback(() => {
    const video = videoRef.current;
    if (!video) return;
    if (video.paused) void video.play().catch(() => undefined);
    else video.pause();
  }, []);
  const minimize = useCallback(() => { pinnedRef.current = true; }, []);
  const retry = useCallback(() => { if (currentRef.current) load(currentRef.current); }, [load]);

  useEffect(() => {
    if (player.isPlaying) videoRef.current?.pause();
  }, [player.isPlaying]);

  const value = useMemo<VideoSessionApi>(() => ({ current, loading, error, playing, expanded, open, mount, toggle, minimize, close, retry, video: element }), [current, loading, error, playing, expanded, open, mount, toggle, minimize, close, retry, element]);
  return <VideoSessionContext.Provider value={value}>{children}</VideoSessionContext.Provider>;
}

export function useVideoSession() {
  const session = useContext(VideoSessionContext);
  if (!session) throw new Error("useVideoSession must be used inside VideoSessionProvider");
  return session;
}
