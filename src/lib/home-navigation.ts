/** Home navigation goes to the catalog, not the public welcome page. */
export const HOME_PATH = "/home";

export function homeNavigationPath(path: string): string {
  return path === "/" ? HOME_PATH : path;
}