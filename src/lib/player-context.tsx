import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { toast } from "sonner";
import { cancelAudioPrewarm, getSignedAudioUrl, peekSignedAudioUrl, prewarmAudio } from "@/lib/useSignedAudio";
import { preloadSignedImage } from "@/lib/useSignedAvatar";
import { supabase } from "@/integrations/supabase/client";
import { incrementTrackPlayCount, updatePlaybackProgress } from "@/lib/play-counts.functions";

import { clearLastPosition, getPreferences, isDataSaverActive, readLastPosition, saveLastPosition } from "@/lib/app-preferences";
import { PlaybackProgress } from "@/lib/playback-progress";
import { signVideoPath } from "@/lib/video-urls";
import { claimMedia, playbackFailureMessage, SILENT_AUDIO } from "@/lib/player-media";
import { PlaybackTrace, errorLabel, mediaErrorLabel, mediaSourceLabel, reportPlaybackFailure } from "@/lib/playback-diagnostics";

/** Fired after a play has been saved; detail = { trackId, playCount }. */
export const PLAY_COUNT_EVENT = "tunevio:play-count";

export interface PlayerTrack {
  id: string;
  title: string;
  artist: string;
  audioUrl: string;
  mediaType?: "audio" | "video";
  videoUrl?: string;
  coverUrl?: string | null;
  durationSec?: number | null;
  artistId?: string | null;
  /** When true, playback is capped at PREVIEW_LIMIT_SEC seconds. */
  preview?: boolean;
}

export const PREVIEW_LIMIT_SEC = 30;

/** Stops the music after a set time, or when the current song finishes. */
export interface SleepTimer { endsAt: number | null; endOfTrack: boolean }
const SLEEP_OFF: SleepTimer = { endsAt: null, endOfTrack: false };

interface PlayerState {
  transitionDirection: -1 | 1;
  track: PlayerTrack | null;
  queue: PlayerTrack[];
  isPlaying: boolean;
  progress: number;
  duration: number;
  volume: number;
  shuffle: boolean;
  repeat: "off" | "all" | "one";
}

interface PlayerApi extends PlayerState {
  videoMode: boolean;
  setVideoMode: (value: boolean) => void;
  mountVideo: (container: HTMLElement, priority?: number) => () => void;
  getVideoElement: () => HTMLVideoElement | null;
  playbackError: string;
  detailTrack: PlayerTrack | null;
  detailQueue: PlayerTrack[];
  openDetails: (track: PlayerTrack, queue?: PlayerTrack[]) => void;
  closeDetails: () => void;
  play: (track?: PlayerTrack, queue?: PlayerTrack[]) => void;
  pause: () => void;
  toggle: () => void;
  next: () => void;
  prev: () => void;
  seek: (sec: number) => void;
  setVolume: (v: number) => void;
  toggleShuffle: () => void;
  cycleRepeat: () => void;
  setPreviewLimitHandler: (fn: (() => void) | null) => void;
  sleepTimer: SleepTimer;
  /** Minutes from now, "track" for the end of the current song, or null to turn it off. */
  setSleepTimer: (value: number | "track" | null) => void;
}

const Ctx = createContext<PlayerApi | null>(null);

export function PlayerProvider({ children }: { children: ReactNode }) {
  const [detailTrack, setDetailTrack] = useState<PlayerTrack | null>(null);
  const [detailQueue, setDetailQueue] = useState<PlayerTrack[]>([]);
  const openDetails = useCallback((track: PlayerTrack, queue?: PlayerTrack[]) => {
    preloadSignedImage(track.coverUrl, 960);
    setDetailTrack(track);
    setDetailQueue(queue ?? [track]);
  }, []);
  const closeDetails = useCallback(() => setDetailTrack(null), []);
  const audioRef = useRef<HTMLMediaElement | null>(null);
  const musicRef = useRef<HTMLAudioElement | null>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const getVideoElement = useCallback(() => videoRef.current, []);
  const parkingRef = useRef<HTMLDivElement | null>(null);
  const [videoMode, setVideoMode] = useState(true);
  const [playbackError, setPlaybackError] = useState("");
  // Nothing else shows this yet, so a song that fails to start is never silent.
  useEffect(() => { if (playbackError) toast.error(playbackError, { id: "player-error" }); }, [playbackError]);
  // Stack of mounted video canvases: when the top one (e.g. the expanded player)
  // unmounts, the shared element returns to the previous still-mounted canvas.
  const videoHostsRef = useRef<{ container: HTMLElement; priority: number }[]>([]);
  const mountVideo = useCallback((container: HTMLElement, priority = 1) => {
    const attach = () => {
      const video = videoRef.current;
      if (!video) return;
      const host = [...videoHostsRef.current].reverse()
        .filter((host) => host.container.isConnected !== false)
        .sort((a, b) => b.priority - a.priority)[0]?.container ?? parkingRef.current;
      if (host && video.parentElement !== host) host.appendChild(video);
    };
    videoHostsRef.current = [...videoHostsRef.current.filter((host) => host.container !== container), { container, priority }];
    attach();
    return () => {
      videoHostsRef.current = videoHostsRef.current.filter((host) => host.container !== container);
      attach();
    };
  }, []);
  const [sleepTimer, setSleepTimerState] = useState<SleepTimer>(SLEEP_OFF);
  const sleepTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const sleepAtTrackEndRef = useRef(false);
  // The next song fades in only when the player moved on by itself.
  const fadeInNextRef = useRef(false);
  const fadeInActiveRef = useRef(false);
  const canFadeRef = useRef(false);
  const positionSavedAtRef = useRef(0);
  const stateRef = useRef<PlayerState | null>(null);
  const playTokenRef = useRef(0);
  // One pending count per playback start; cleared once the audio really plays.
  const pendingCountRef = useRef<{ token: number; trackId: string } | null>(null);
  const progressSessionRef = useRef<{ trackId: string; progress: PlaybackProgress; eventId: string | null; qualified: boolean; saving: boolean; nextSave: number } | null>(null);
  const [state, setState] = useState<PlayerState>({
    transitionDirection: 1,
    track: null,
    queue: [],
    isPlaying: false,
    progress: 0,
    duration: 0,
    volume: 0.8,
    shuffle: false,
    repeat: "off",
  });
  stateRef.current = state;
  // Restore the last queue (not playback) on this device so it survives a new session.
  const queueRestoredRef = useRef(false);
  useEffect(() => {
    try {
      const saved = JSON.parse(localStorage.getItem("tunevio:queue") ?? "[]");
      if (Array.isArray(saved) && saved.length) setState((p) => (p.queue.length ? p : { ...p, queue: saved.slice(0, 200) }));
    } catch { /* ignore corrupt storage */ }
    queueRestoredRef.current = true;
  }, []);
  useEffect(() => {
    if (!queueRestoredRef.current) return;
    try { localStorage.setItem("tunevio:queue", JSON.stringify(state.queue.slice(0, 200))); } catch { /* storage full or blocked */ }
  }, [state.queue]);


  const previewLimitHandlerRef = useRef<(() => void) | null>(null);
  const setPreviewLimitHandler = useCallback((fn: (() => void) | null) => {
    previewLimitHandlerRef.current = fn;
  }, []);

  // iOS only lets audio start during the tap itself. Signing the link takes a
  // moment, so the first tap starts a silent clip on the music element right
  // away; the real song then replaces it on that already-allowed element.
  const primingRef = useRef<HTMLMediaElement | null>(null);
  const unlockedRef = useRef(false);
  // The current attempt to start a song, kept so a failure can say where it stopped.
  const traceRef = useRef<PlaybackTrace | null>(null);
  const watchdogRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const playAudio = useCallback(async (track: PlayerTrack) => {
    const a = track.mediaType === "video" ? videoRef.current : musicRef.current;
    if (!a) return;
    if (primingRef.current) { primingRef.current.pause(); primingRef.current = null; }
    if (track.mediaType === "video") { pendingCountRef.current = null; progressSessionRef.current = null; }
    claimMedia(a, audioRef.current);
    audioRef.current = a;
    const prefs = getPreferences();
    const fadeIn = fadeInNextRef.current && canFadeRef.current && prefs.crossfadeSeconds > 0 && track.mediaType !== "video";
    fadeInNextRef.current = false;
    fadeInActiveRef.current = fadeIn;
    a.volume = (stateRef.current?.volume ?? 0.8) * (fadeIn ? 0.05 : 1);
    if (a === musicRef.current) a.preload = isDataSaverActive(prefs) ? "metadata" : "auto";
    setPlaybackError("");
    const token = ++playTokenRef.current;
    const trace = new PlaybackTrace(track.id, track.mediaType === "video" ? "video" : "audio");
    traceRef.current = trace;
    trace.mark("tap", `paused=${a.paused} unlocked=${unlockedRef.current}`);
    if (watchdogRef.current) clearTimeout(watchdogRef.current);
    // A start that never reaches real sound is reported instead of failing silently.
    watchdogRef.current = setTimeout(() => {
      if (token !== playTokenRef.current || traceRef.current !== trace) return;
      trace.mark("no-sound-after-15s");
      reportPlaybackFailure("stalled", trace, a);
    }, 15000);
    if (track.mediaType !== "video" && (progressSessionRef.current?.trackId !== track.id || a.ended)) {
      pendingCountRef.current = { token, trackId: track.id };
      progressSessionRef.current = null;
    } else if (pendingCountRef.current) {
      pendingCountRef.current.token = token;
    }
    cancelAudioPrewarm();
    // A link prepared ahead of time starts the song at once, with no silent clip and no wait.
    const ready = track.mediaType === "video" ? null : peekSignedAudioUrl(track.audioUrl);
    if (!ready && track.mediaType !== "video" && !unlockedRef.current && a.paused) {
      primingRef.current = a;
      a.src = SILENT_AUDIO;
      a.play().then(() => { unlockedRef.current = true; trace.mark("prime-ok"); }).catch((error) => { trace.mark("prime-failed", errorLabel(error)); });
    }
    const signStarted = Date.now();
    const src = ready ?? (track.mediaType === "video"
      ? await signVideoPath(track.videoUrl)
      : (await getSignedAudioUrl(track.audioUrl)) ?? track.audioUrl);
    trace.mark("link", `${ready ? "ready" : `${Date.now() - signStarted}ms`} ${mediaSourceLabel(src)}${src && src === track.audioUrl && track.mediaType !== "video" ? " unsigned" : ""}`);
    if (token !== playTokenRef.current || audioRef.current !== a) { trace.mark("replaced"); return; }
    if (primingRef.current === a) { primingRef.current = null; if (!src) a.pause(); }
    if (!src) {
      reportPlaybackFailure("no-link", trace, a);
      setPlaybackError("This media is unavailable. Please try again."); setState(p => ({ ...p, isPlaying: false })); return;
    }
    const fresh = a.src !== src;
    if (fresh) a.src = src;
    if (fresh && track.mediaType !== "video" && !track.preview && prefs.rememberPosition) {
      // Pick up the last song where it stopped; the start is still one play.
      const at = readLastPosition(track.id);
      if (at > 10) a.addEventListener("loadedmetadata", () => {
        if (token === playTokenRef.current && Number.isFinite(a.duration) && at < a.duration - 10) a.currentTime = at;
      }, { once: true });
    }
    try {
      trace.mark("play-called");
      await a.play();
      trace.mark("play-ok");
      if (a === musicRef.current) unlockedRef.current = true;
    } catch (error) {
      trace.mark("play-failed", errorLabel(error));
      if (token !== playTokenRef.current) return;
      const message = playbackFailureMessage(error);
      if (message) { reportPlaybackFailure("play-rejected", trace, a); setPlaybackError(message); }
      setState((p) => ({ ...p, isPlaying: false }));
    }
  }, []);

  // lazy create audio element on client
  useEffect(() => {
    if (typeof window === "undefined") return;
    const a = new Audio();
    const video = document.createElement("video");
    video.playsInline = true;
    video.preload = "metadata";
    video.className = "h-full w-full object-contain";
    video.setAttribute("aria-label", "Current music video");
    videoRef.current = video;
    musicRef.current = a;
    parkingRef.current?.appendChild(video);
    a.preload = "auto";
    a.volume = stateRef.current?.volume ?? 0.8;
    audioRef.current = a;
    // iPhone and iPad ignore volume changes, so fades are only used where they work.
    a.volume = 0.5; canFadeRef.current = a.volume === 0.5; a.volume = stateRef.current?.volume ?? 0.8;
    const connect = (a: HTMLMediaElement) => {
    const onTime = () => {
      if (primingRef.current === a || audioRef.current !== a) return;
      const session = progressSessionRef.current;
      if (session) {
        const seconds = session.progress.sample(a.currentTime, performance.now(), !a.paused, a.seeking);
        if (session.eventId && seconds >= session.nextSave && !session.saving && !session.qualified) {
          session.saving = true;
          session.nextSave = seconds + 5;
          void updatePlaybackProgress({ data: { eventId: session.eventId, seconds } })
            .then((result) => { session.qualified = result.qualified; })
            .catch((error) => console.error("[player] failed to save playback progress", error))
            .finally(() => { session.saving = false; });
        }
      }
      const s = stateRef.current;
      if (s?.track?.preview && a.currentTime >= PREVIEW_LIMIT_SEC) {
        a.pause();
        a.currentTime = 0;
        setState((p) => ({ ...p, isPlaying: false, progress: 0 }));
        previewLimitHandlerRef.current?.();
        return;
      }
      if (a === musicRef.current && s?.track && !s.track.preview) {
        const prefs = getPreferences();
        if (prefs.rememberPosition && performance.now() - positionSavedAtRef.current > 5000) {
          positionSavedAtRef.current = performance.now();
          saveLastPosition(s.track.id, a.currentTime);
        }
        // Fade the ending song out and a song the player moved to by itself in.
        const fade = canFadeRef.current ? prefs.crossfadeSeconds : 0;
        let level = 1;
        if (fade > 0) {
          const left = a.duration - a.currentTime;
          const at = s.queue.findIndex((t) => t.id === s.track?.id);
          const continues = prefs.autoplay && s.repeat !== "one" && Boolean(s.queue[at + 1] ?? (s.repeat === "all" ? s.queue[0] : null));
          if (continues && Number.isFinite(left) && a.duration > fade * 3) level = Math.min(level, Math.max(0, left / fade));
          if (fadeInActiveRef.current) {
            if (a.currentTime >= fade) fadeInActiveRef.current = false;
            else level = Math.min(level, Math.max(0.05, a.currentTime / fade));
          }
        }
        const target = s.volume * level;
        if (Math.abs(a.volume - target) > 0.01) a.volume = target;
      }
      setState((s2) => ({ ...s2, progress: a.currentTime }));
    };
    const onMeta = () => { if (primingRef.current !== a && audioRef.current === a) setState((s) => ({ ...s, duration: Number.isFinite(a.duration) ? a.duration : 0 })); };
    const onPlay = () => { if (primingRef.current !== a && audioRef.current === a) setState((s) => ({ ...s, isPlaying: true })); };
    const onPlaying = () => {
      if (primingRef.current !== a && audioRef.current === a && a.src !== SILENT_AUDIO) {
        if (watchdogRef.current) { clearTimeout(watchdogRef.current); watchdogRef.current = null; }
        traceRef.current?.mark("sound");
        console.info("[player] playing", traceRef.current?.trackId, traceRef.current?.steps);
        // Once this song is audible, get the next one ready so the change is immediate.
        const now = stateRef.current;
        const prefs = getPreferences();
        if (prefs.gapless && !isDataSaverActive(prefs) && now?.track && !now.shuffle && now.repeat !== "one") {
          const at = now.queue.findIndex((t) => t.id === now.track?.id);
          const upcoming = now.queue[at + 1] ?? (now.repeat === "all" ? now.queue[0] : null);
          if (upcoming && upcoming.id !== now.track.id && upcoming.mediaType !== "video") {
            preloadSignedImage(upcoming.coverUrl, 960);
            void prewarmAudio(upcoming.audioUrl);
          }
        }
      }
      if (primingRef.current === a || audioRef.current !== a || stateRef.current?.track?.mediaType === "video") return;
      if (a.src === SILENT_AUDIO) return; // the silent starter clip is never a play
      progressSessionRef.current?.progress.resetPosition(a.currentTime, performance.now());
      const pending = pendingCountRef.current;
      if (!pending || pending.token !== playTokenRef.current) return;
      pendingCountRef.current = null;
      const session = { trackId: pending.trackId, progress: new PlaybackProgress(), eventId: null as string | null, qualified: false, saving: false, nextSave: 30 };
      session.progress.resetPosition(a.currentTime, performance.now());
      progressSessionRef.current = session;
      void (async () => {
        const { data } = await supabase.auth.getSession();
        if (!data.session) return; // signed-out previews are not counted
        try {
          const res = await incrementTrackPlayCount({
            data: { trackId: pending.trackId, playId: `${pending.trackId}:${Date.now()}:${pending.token}` },
          });
          session.eventId = res.eventId;
          window.dispatchEvent(new CustomEvent(PLAY_COUNT_EVENT, {
            detail: { trackId: res.trackId, playCount: res.play_count },
          }));
        } catch (err) {
          console.error("[player] failed to save play", err);
        }
      })();
    };
    const onPause = () => {
      if (primingRef.current === a || audioRef.current !== a) return;
      progressSessionRef.current?.progress.resetPosition(a.currentTime, performance.now());
      setState((s) => ({ ...s, isPlaying: false }));
    };
    const onSeek = () => progressSessionRef.current?.progress.resetPosition(a.currentTime, performance.now());
    const onEnd = () => {
      if (primingRef.current === a || audioRef.current !== a) return;
      const s = stateRef.current; if (!s) return;
      if (a === musicRef.current) clearLastPosition();
      if (sleepAtTrackEndRef.current) {
        sleepAtTrackEndRef.current = false;
        setSleepTimerState(SLEEP_OFF);
        setState((p) => ({ ...p, isPlaying: false }));
        return;
      }
      if (s.repeat === "one") { a.currentTime = 0; a.play().catch(() => {}); return; }
      const idx = s.queue.findIndex((t) => t.id === s.track?.id);
      // With Autoplay off the queue waits for the listener.
      const nxt = getPreferences().autoplay ? s.queue[idx + 1] ?? (s.repeat === "all" ? s.queue[0] : null) : null;
      if (nxt) {
        fadeInNextRef.current = true;
        setVideoMode(nxt.mediaType === "video");
        void playAudio(nxt);
        setDetailTrack((detail) => detail ? nxt : null);
        setState((p) => ({ ...p, track: nxt, transitionDirection: 1, progress: 0, duration: 0, isPlaying: true }));
      } else {
        setState((p) => ({ ...p, isPlaying: false }));
      }
    };
    const onError = () => {
      if (primingRef.current === a || audioRef.current !== a) return;
      const trace = traceRef.current;
      if (trace) { trace.mark("media-error", mediaErrorLabel(a.error)); reportPlaybackFailure("media-error", trace, a); }
      if (watchdogRef.current) { clearTimeout(watchdogRef.current); watchdogRef.current = null; }
      setPlaybackError("This media could not load. Please try again."); setState(s => ({ ...s, isPlaying: false }));
    };
    a.addEventListener("error", onError);
    a.addEventListener("timeupdate", onTime);
    a.addEventListener("loadedmetadata", onMeta);
    a.addEventListener("durationchange", onMeta);
    a.addEventListener("play", onPlay);
    a.addEventListener("playing", onPlaying);
    a.addEventListener("pause", onPause);
    a.addEventListener("ended", onEnd);
    a.addEventListener("seeking", onSeek);
    a.addEventListener("seeked", onSeek);
    return () => {
      a.pause();
      a.removeEventListener("error", onError);
      a.removeEventListener("timeupdate", onTime);
      a.removeEventListener("loadedmetadata", onMeta);
      a.removeEventListener("durationchange", onMeta);
      a.removeEventListener("play", onPlay);
      a.removeEventListener("playing", onPlaying);
      a.removeEventListener("pause", onPause);
      a.removeEventListener("ended", onEnd);
      a.removeEventListener("seeking", onSeek);
      a.removeEventListener("seeked", onSeek);
    };
    };
    const disconnectAudio = connect(a), disconnectVideo = connect(video);
    return () => { disconnectAudio(); disconnectVideo(); video.remove(); };
  }, [playAudio]);

  const play = useCallback((track?: PlayerTrack, queue?: PlayerTrack[]) => {
    const a = audioRef.current; if (!a) return;
    const s = stateRef.current; if (!s) return;
    const t = track ?? s.track; if (!t) return;
    preloadSignedImage(t.coverUrl, 960);
    const nextQueue = queue ?? (s.queue.length ? s.queue : [t]);
    if (s.track?.id === t.id && !audioRef.current?.ended) { void playAudio(t); return; }
    setVideoMode(t.mediaType === "video");
    void playAudio(t);
    setDetailTrack((detail) => detail ? t : null);
    setDetailQueue((detail) => detail.length ? nextQueue : detail);
    setState((p) => ({ ...p, track: t, transitionDirection: 1, queue: nextQueue, isPlaying: true, progress: 0, duration: 0 }));
  }, [playAudio]);

  const pause = useCallback(() => {
    ++playTokenRef.current;
    if (watchdogRef.current) { clearTimeout(watchdogRef.current); watchdogRef.current = null; }
    traceRef.current?.mark("paused-by-app");
    audioRef.current?.pause(); setState(s => ({ ...s, isPlaying: false }));
  }, []);

  const setSleepTimer = useCallback((value: number | "track" | null) => {
    if (sleepTimeoutRef.current) { clearTimeout(sleepTimeoutRef.current); sleepTimeoutRef.current = null; }
    sleepAtTrackEndRef.current = value === "track";
    if (typeof value !== "number" || !(value > 0)) { setSleepTimerState({ endsAt: null, endOfTrack: value === "track" }); return; }
    sleepTimeoutRef.current = setTimeout(() => {
      sleepTimeoutRef.current = null;
      setSleepTimerState(SLEEP_OFF);
      pause();
    }, value * 60_000);
    setSleepTimerState({ endsAt: Date.now() + value * 60_000, endOfTrack: false });
  }, [pause]);
  useEffect(() => () => { if (sleepTimeoutRef.current) clearTimeout(sleepTimeoutRef.current); }, []);

  // With Background Playback off, music stops when the app is no longer on screen.
  useEffect(() => {
    if (typeof document === "undefined" || typeof document.addEventListener !== "function") return;
    const onVisibility = () => {
      const music = musicRef.current;
      if (document.visibilityState === "hidden" && !getPreferences().backgroundPlayback && music && audioRef.current === music && !music.paused) pause();
    };
    document.addEventListener("visibilitychange", onVisibility);
    return () => document.removeEventListener("visibilitychange", onVisibility);
  }, [pause]);

  const toggle = useCallback(() => {
    const a = audioRef.current; const s = stateRef.current;
    if (!a || !s?.track) return;
    if (a.paused) { void playAudio(s.track); } else { a.pause(); }
  }, [playAudio]);

  const next = useCallback(() => {
    const a = audioRef.current; const s = stateRef.current;
    if (!a || !s || !s.queue.length) return;
    const idx = s.queue.findIndex((t) => t.id === s.track?.id);
    let nxt: PlayerTrack | null;
    if (s.shuffle && s.queue.length > 1) {
      let r = idx;
      while (r === idx) r = Math.floor(Math.random() * s.queue.length);
      nxt = s.queue[r] ?? null;
    } else {
      nxt = s.queue[idx + 1] ?? (s.repeat === "all" ? s.queue[0] : null);
    }
    if (!nxt) return;
    preloadSignedImage(nxt.coverUrl, 960);
    setVideoMode(nxt.mediaType === "video");
    void playAudio(nxt);
    setDetailTrack((detail) => detail ? nxt : null);
    setState((p) => ({ ...p, track: nxt, transitionDirection: 1, isPlaying: true, progress: 0, duration: 0 }));
  }, [playAudio]);

  const prev = useCallback(() => {
    const a = audioRef.current; const s = stateRef.current;
    if (!a || !s || !s.queue.length) return;
    // If we're past 3s, restart current track instead of going back
    if (a.currentTime > 3) { a.currentTime = 0; return; }
    const idx = s.queue.findIndex((t) => t.id === s.track?.id);
    const prv = s.queue[idx - 1] ?? (s.repeat === "all" ? s.queue[s.queue.length - 1] : s.queue[0]);
    if (!prv) return;
    preloadSignedImage(prv.coverUrl, 960);
    setVideoMode(prv.mediaType === "video");
    void playAudio(prv);
    setDetailTrack((detail) => detail ? prv : null);
    setState((p) => ({ ...p, track: prv, transitionDirection: -1, isPlaying: true, progress: 0, duration: 0 }));
  }, [playAudio]);

  const seek = useCallback((sec: number) => { const a = audioRef.current; if (a) { a.currentTime = sec; setState((s) => ({ ...s, progress: sec })); } }, []);
  const setVolume = useCallback((v: number) => { const a = audioRef.current; if (a) a.volume = v; setState((s) => ({ ...s, volume: v })); }, []);
  const toggleShuffle = useCallback(() => setState((s) => ({ ...s, shuffle: !s.shuffle })), []);
  const cycleRepeat = useCallback(() => setState((s) => ({ ...s, repeat: s.repeat === "off" ? "all" : s.repeat === "all" ? "one" : "off" })), []);

  const value = useMemo<PlayerApi>(() => ({ ...state, videoMode, setVideoMode, mountVideo, getVideoElement, playbackError, detailTrack, detailQueue, openDetails, closeDetails, play, pause, toggle, next, prev, seek, setVolume, toggleShuffle, cycleRepeat, setPreviewLimitHandler, sleepTimer, setSleepTimer }), [state, videoMode, mountVideo, getVideoElement, playbackError, detailTrack, detailQueue, openDetails, closeDetails, play, pause, toggle, next, prev, seek, setVolume, toggleShuffle, cycleRepeat, setPreviewLimitHandler, sleepTimer, setSleepTimer]);
  return <Ctx.Provider value={value}>{children}<div ref={parkingRef} hidden aria-hidden="true" /></Ctx.Provider>;
}

export function usePlayer() {
  const v = useContext(Ctx);
  if (!v) throw new Error("usePlayer must be used inside PlayerProvider");
  return v;
}