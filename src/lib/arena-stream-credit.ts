import { PlaybackProgress } from "@/lib/playback-progress";

/** Audible seconds a room listener needs before the stream is reported. */
export const ARENA_QUALIFY_SECONDS = 30;
const REPORT_RETRY_MS = 3000;
const MAX_START_ATTEMPTS = 3;
const MAX_REPORT_ATTEMPTS = 8;

export type ArenaStreamApi = {
  /** Opens the listener's record; null means this listener is not eligible. */
  start: (trackId: string) => Promise<string | null>;
  /** Reports measured seconds; true once the server accepts the stream. */
  progress: (eventId: string, seconds: number) => Promise<boolean>;
};

/** Sound is reaching the listener: playing, not muted, volume above zero. */
export function isAudible(el: { paused: boolean; ended: boolean; muted: boolean; volume: number }) {
  return !el.paused && !el.ended && !el.muted && el.volume > 0;
}

/**
 * Tracks one listener hearing one room song. Counts only audible playback
 * (never muted, paused or seeked time) and reports once at 30 seconds. The
 * server decides whether the stream counts.
 */
export class ArenaStreamTracker {
  state: "idle" | "starting" | "tracking" | "ineligible" | "qualified" = "idle";
  private readonly measured = new PlaybackProgress();
  private eventId: string | null = null;
  private startAttempts = 0;
  private reportAttempts = 0;
  private reporting = false;
  private nextReportAt = 0;

  constructor(private readonly api: ArenaStreamApi, private readonly trackId: string) {}

  sample(position: number, now: number, audible: boolean, seeking: boolean) {
    if (this.state === "ineligible" || this.state === "qualified") return;
    const seconds = this.measured.sample(position, now, audible, seeking);
    if (!audible) return;
    if (this.state === "idle") { this.open(); return; }
    if (this.state !== "tracking" || !this.eventId || this.reporting) return;
    if (seconds < ARENA_QUALIFY_SECONDS || now < this.nextReportAt) return;
    this.report(this.eventId, seconds, now);
  }

  private open() {
    this.state = "starting";
    this.startAttempts += 1;
    this.api.start(this.trackId).then(
      (eventId) => {
        this.eventId = eventId;
        this.state = eventId ? "tracking" : "ineligible";
      },
      () => { this.state = this.startAttempts >= MAX_START_ATTEMPTS ? "ineligible" : "idle"; },
    );
  }

  private report(eventId: string, seconds: number, now: number) {
    this.reporting = true;
    this.reportAttempts += 1;
    this.nextReportAt = now + REPORT_RETRY_MS;
    const settle = (qualified: boolean) => {
      this.reporting = false;
      if (qualified) this.state = "qualified";
      else if (this.reportAttempts >= MAX_REPORT_ATTEMPTS) this.state = "ineligible";
    };
    this.api.progress(eventId, seconds).then(settle, () => settle(false));
  }
}
