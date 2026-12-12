/** Opening destination only; this does not grant access or change authentication. */
export function appEntryDestination(native: boolean, signedIn: boolean, hasAccount: boolean): "/home" | "/login" | null {
  if (signedIn) return "/home";
  return native || hasAccount ? "/login" : null;
}