import { useEffect } from "react";
import { usePlayer } from "@/lib/player-context";
import { useSignedAvatarUrl } from "@/lib/useSignedAvatar";
import { useRouterState } from "@tanstack/react-router";
import { hasNativeMusicSession, isLiveProductionPath, TunevioAudioSession } from "@/lib/native-audio";

const FALLBACK = [
  { src: "/icon-512.png", sizes: "512x512", type: "image/png" },
  { src: "/icon-192.png", sizes: "192x192", type: "image/png" },
];

/**
 * Feeds the shared player into the OS media controls (iPhone Dynamic Island,
 * lock screen, Android notification). Shows the song's artwork, falling back
 * to the Tunevio icon when the track has none.
 */
export function MediaSessionSync() {
  const { track, isPlaying, progress, duration, play, pause, next, prev, seek } = usePlayer();
  const cover = useSignedAvatarUrl(track?.coverUrl ?? undefined);
  const path = useRouterState({ select: (s) => s.location.pathname });
  const liveProduction = isLiveProductionPath(path);

  useEffect(() => {
    if (!hasNativeMusicSession() || liveProduction) return;
    let disposed = false;
    let remove: (() => Promise<void>) | undefined;
    void TunevioAudioSession.addListener("command", (event) => {
      if (event.action === "play") play();
      if (event.action === "pause") pause();
      if (event.action === "next") next();
      if (event.action === "previous") prev();
      if (event.action === "seek" && typeof event.position === "number") seek(event.position);
    }).then((listener) => {
      if (disposed) void listener.remove();
      else remove = () => listener.remove();
    }).catch(() => {});
    return () => { disposed = true; void remove?.(); };
  }, [play, pause, next, prev, seek, liveProduction]);

  useEffect(() => {
    if (!hasNativeMusicSession()) return;
    if (!track || liveProduction) { void TunevioAudioSession.clear().catch(() => {}); return; }
    void TunevioAudioSession.update({ title: track.title, artist: track.artist,
      artwork: cover ?? "", playing: isPlaying, position: Math.max(0, progress),
      duration: Number.isFinite(duration) ? Math.max(0, duration) : 0,
    }).catch(() => {});
  }, [track?.id, track?.title, track?.artist, cover, isPlaying, progress, duration, liveProduction]);

  useEffect(() => {
    if (typeof navigator === "undefined" || !("mediaSession" in navigator) || hasNativeMusicSession() || liveProduction) return;
    if (!track) { navigator.mediaSession.metadata = null; return; }
    const artwork = cover
      ? ["96x96", "256x256", "512x512"].map((sizes) => ({ src: cover, sizes }))
      : FALLBACK;
    navigator.mediaSession.metadata = new MediaMetadata({ title: track.title, artist: track.artist, album: "Tunevio", artwork });
  }, [track?.id, track?.title, track?.artist, cover, liveProduction]);

  useEffect(() => {
    if (typeof navigator === "undefined" || !("mediaSession" in navigator) || hasNativeMusicSession() || liveProduction) return;
    navigator.mediaSession.playbackState = track ? (isPlaying ? "playing" : "paused") : "none";
  }, [isPlaying, track, liveProduction]);

  useEffect(() => {
    if (typeof navigator === "undefined" || !("mediaSession" in navigator) || hasNativeMusicSession() || liveProduction) return;
    const ms = navigator.mediaSession;
    const set = (a: MediaSessionAction, h: MediaSessionActionHandler | null) => { try { ms.setActionHandler(a, h); } catch { /* unsupported */ } };
    set("play", () => play());
    set("pause", () => pause());
    set("nexttrack", () => next());
    set("previoustrack", () => prev());
    set("seekto", (d) => { if (typeof d.seekTime === "number") seek(d.seekTime); });
    return () => { (["play", "pause", "nexttrack", "previoustrack", "seekto"] as MediaSessionAction[]).forEach((a) => set(a, null)); };
  }, [play, pause, next, prev, seek, liveProduction]);

  useEffect(() => {
    if (typeof navigator === "undefined" || !("mediaSession" in navigator) || !track || hasNativeMusicSession() || liveProduction) return;
    if (!duration || !Number.isFinite(duration)) return;
    try { navigator.mediaSession.setPositionState({ duration, position: Math.min(Math.max(progress, 0), duration), playbackRate: 1 }); } catch { /* ignore */ }
  }, [progress, duration, track, liveProduction]);

  return null;
}
