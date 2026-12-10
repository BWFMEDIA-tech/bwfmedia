/** Transfer ownership before starting another source. Never reset the inactive source's clock. */
export function claimMedia(active: HTMLMediaElement, inactive: HTMLMediaElement | null) {
  if (inactive && inactive !== active) inactive.pause();
}
