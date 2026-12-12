import { describe, expect, it } from "vitest";
import { HOME_PATH, homeNavigationPath } from "./home-navigation";

describe("direct Home navigation", () => {
  it("sends Home controls directly to the music homepage", () => {
    expect(HOME_PATH).toBe("/home");
  });

  it("resolves legacy saved Home destinations without visiting the landing page", () => {
    expect(homeNavigationPath("/")).toBe("/home");
  });

  it("preserves other saved destinations and landing-page section links", () => {
    for (const path of ["/home", "/discover", "/profile", "#discover", "/#why"]) {
      expect(homeNavigationPath(path)).toBe(path);
    }
  });
});