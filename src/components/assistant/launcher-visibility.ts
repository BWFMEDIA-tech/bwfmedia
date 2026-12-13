/** Keep the floating assistant out of entry pages and dedicated tools. */
export function showAssistantLauncher(pathname: string): boolean {
  return !["/", "/login", "/signup", "/forgot-password", "/reset-password", "/help", "/go-live", "/messages"].includes(pathname)
    && !pathname.startsWith("/artist/")
    && !pathname.startsWith("/store/checkout");
}