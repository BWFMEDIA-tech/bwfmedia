import type { AuthState } from "./auth-context";

export function showSignedInMobileNavigation(auth: Pick<AuthState, "loading" | "user">): boolean {
  return !auth.loading && auth.user !== null;
}