/** Pages that run their own live audio; the music player stays out of their way. */
export function isLiveProductionPath(path: string): boolean {
  return /^\/(stream-studio|mic-drop|live-stage|stream|stage|broadcast|go-live|play)(\/|$)/.test(path);
}
