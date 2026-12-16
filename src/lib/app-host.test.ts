import { describe, expect, it } from "vitest";
import { appShareUrl, isAppHost } from "./app-host";

describe("isAppHost", () => {
  it("treats app.tunevio.com as the music app", () => expect(isAppHost("app.tunevio.com")).toBe(true));
  it("keeps tunevio.com on the landing page", () => expect(isAppHost("tunevio.com")).toBe(false));
  it("keeps www.tunevio.com on the landing page", () => expect(isAppHost("www.tunevio.com")).toBe(false));
});

describe("appShareUrl", () => {
  it("shares artist profiles on app.tunevio.com", () =>
    expect(appShareUrl("/artist/abc")).toBe("https://app.tunevio.com/artist/abc"));
  it("never lets a path point at another site", () =>
    expect(appShareUrl("//evil.com/x")).toBe("https://app.tunevio.com/"));
});
