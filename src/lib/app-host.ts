/** app.tunevio.com serves the music app; its root opens Home, never the landing page. */
export function isAppHost(hostname: string): boolean {
  return /^app\./i.test(hostname);
}
