/** Down hides the controls; up reveals them. Small movements remain taps. */
export function dockSlideState(deltaY: number, collapsed: boolean): boolean {
  if (deltaY >= 24) return true;
  if (deltaY <= -24) return false;
  return collapsed;
}