/** Transfer ownership before starting another source. Never reset the inactive source's clock. */
export function claimMedia(active: HTMLMediaElement, inactive: HTMLMediaElement | null) {
  if (inactive && inactive !== active) inactive.pause();
}

/** A few silent samples, used to start the music element inside the user's tap. */
export const SILENT_AUDIO = "data:audio/wav;base64,UklGRigAAABXQVZFZm10IBAAAAABAAEARKwAAIhYAQACABAAZGF0YQQAAAAAAAAA";

/** What to tell the listener when a song fails to start; empty when it was only replaced by another song. */
export function playbackFailureMessage(error: unknown): string {
  const name = error instanceof Error ? error.name : "";
  if (name === "AbortError") return "";
  if (name === "NotAllowedError") return "Tap play again to start the music.";
  return "This song could not start. Please try again.";
}
