import { useEffect, type RefObject } from "react";
import { useServerFn } from "@tanstack/react-start";
import { supabase } from "@/integrations/supabase/client";
import { startArenaAudienceStream, updatePlaybackProgress } from "@/lib/play-counts.functions";
import { ArenaStreamTracker, isAudible } from "@/lib/arena-stream-credit";

/**
 * Credits a signed-in listener's stream for a song the host is playing in an
 * Arena room, measured on the audio element they are actually hearing.
 * Visitors without an account, the host and the song's artist earn nothing.
 */
export function useArenaStreamCredit(audioRef: RefObject<HTMLAudioElement | null>, arenaTrackId: string | null | undefined) {
  const startFn = useServerFn(startArenaAudienceStream);
  const progressFn = useServerFn(updatePlaybackProgress);
  useEffect(() => {
    const el = audioRef.current;
    if (!el || !arenaTrackId) return;
    const tracker = new ArenaStreamTracker({
      start: async (trackId) => {
        const { data } = await supabase.auth.getSession();
        if (!data.session) return null;
        return (await startFn({ data: { trackId } })).eventId;
      },
      progress: async (eventId, seconds) => (await progressFn({ data: { eventId, seconds } })).qualified,
    }, arenaTrackId);
    const sample = () => tracker.sample(el.currentTime, Date.now(), isAudible(el), el.seeking);
    const events = ["timeupdate", "pause", "volumechange", "seeking"] as const;
    events.forEach((name) => el.addEventListener(name, sample));
    return () => events.forEach((name) => el.removeEventListener(name, sample));
  }, [audioRef, arenaTrackId, startFn, progressFn]);
}
