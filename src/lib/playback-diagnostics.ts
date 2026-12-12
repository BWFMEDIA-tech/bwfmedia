import { reportPlaybackIssue } from "@/lib/playback-diagnostics.functions";

export type PlaybackStep = { ms: number; step: string; detail?: string };

/** Ordered record of one attempt to start a song, from the tap to real sound. */
export class PlaybackTrace {
  readonly steps: PlaybackStep[] = [];
  private readonly startedAt: number;
  constructor(readonly trackId: string, readonly mediaType: "audio" | "video", now = Date.now()) {
    this.startedAt = now;
  }
  mark(step: string, detail?: string, now = Date.now()) {
    if (this.steps.length >= 30) return;
    this.steps.push({ ms: Math.max(0, now - this.startedAt), step, ...(detail ? { detail: detail.slice(0, 160) } : {}) });
  }
}

/** Where a media link points, without its private access token. */
export function mediaSourceLabel(src: string | null | undefined): string {
  if (!src) return "none";
  if (src.startsWith("data:")) return "data";
  if (src.startsWith("blob:")) return "blob";
  try {
    const url = new URL(src, "https://tunevio.com");
    return `${url.host}${url.pathname.split("/").slice(0, 5).join("/")}`.slice(0, 120);
  } catch { return "invalid"; }
}

export function mediaErrorLabel(error: MediaError | null | undefined): string {
  if (!error) return "none";
  const names: Record<number, string> = { 1: "aborted", 2: "network", 3: "decode", 4: "source-not-supported" };
  return `${names[error.code] ?? `code-${error.code}`}${error.message ? `: ${error.message}` : ""}`;
}

export function errorLabel(error: unknown): string {
  if (error instanceof Error) return `${error.name}: ${error.message}`;
  return typeof error === "string" ? error : "unknown";
}

const MAX_REPORTS = 6;
let sent = 0;

/** Log a failed start and send it to Tunevio so it can be read later. Never throws. */
export function reportPlaybackFailure(reason: string, trace: PlaybackTrace, media?: HTMLMediaElement | null) {
  const state = media ? `ready=${media.readyState} net=${media.networkState} paused=${media.paused} t=${media.currentTime.toFixed(1)} err=${mediaErrorLabel(media.error)}` : "no-element";
  console.warn("[player] playback problem", reason, state, trace.steps);
  if (typeof window === "undefined" || sent >= MAX_REPORTS) return;
  sent += 1;
  const agent = navigator.userAgent;
  void reportPlaybackIssue({ data: {
    reason: reason.slice(0, 80), trackId: trace.trackId, mediaType: trace.mediaType,
    state: state.slice(0, 200), inApp: /TunevioApp/i.test(agent), agent: agent.slice(0, 200),
    path: window.location.pathname.slice(0, 120), steps: trace.steps,
  } }).catch(() => { /* reporting must never affect playback */ });
}
