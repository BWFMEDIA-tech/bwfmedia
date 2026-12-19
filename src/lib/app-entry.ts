/** Opening destination only; this does not grant access or change authentication. */
export function appEntryDestination(native: boolean, signedIn: boolean): "/home" | "/login" | null {
  if (signedIn) return "/home";
  // The public website never sends a signed-out visitor to Sign In on its own.
  return native ? "/login" : null;
}
/** Longest the opening screen waits for the saved session before moving on. */
export const APP_ENTRY_SESSION_TIMEOUT_MS = 1500;

/**
 * Reads whether a saved session exists without ever stalling the opening
 * screen: a failed or slow read counts as signed out, so launch always
 * continues to a visible page. Pages keep their own authorization.
 */
export function readSignedInWithin(read: () => Promise<boolean>, timeoutMs = APP_ENTRY_SESSION_TIMEOUT_MS): Promise<boolean> {
  return new Promise((resolve) => {
    const timer = setTimeout(() => resolve(false), timeoutMs);
    const finish = (signedIn: boolean) => {
      clearTimeout(timer);
      resolve(signedIn);
    };
    try {
      read().then(finish, () => finish(false));
    } catch {
      finish(false);
    }
  });
}
