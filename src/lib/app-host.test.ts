import { describe, expect, it } from "vitest";
import { accountEntryHref, appShareUrl, isAppHost, isWebsiteHost } from "./app-host";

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

describe("website sign-in handoff", () => {
  it("treats tunevio.com and www.tunevio.com as the public website", () => {
    expect(isWebsiteHost("tunevio.com")).toBe(true);
    expect(isWebsiteHost("www.tunevio.com")).toBe(true);
    expect(isWebsiteHost("app.tunevio.com")).toBe(false);
    expect(isWebsiteHost("tunevio.com.evil.com")).toBe(false);
  });
  it("sends Sign In on tunevio.com to app.tunevio.com/login", () =>
    expect(accountEntryHref("/login", "tunevio.com", false)).toBe("https://app.tunevio.com/login"));
  it("sends Join on www.tunevio.com to app.tunevio.com/signup, keeping the chosen role", () =>
    expect(accountEntryHref("/signup?as=artist", "www.tunevio.com", false)).toBe("https://app.tunevio.com/signup?as=artist"));
  it("keeps the installed app on its own address", () =>
    expect(accountEntryHref("/login", "tunevio.com", true)).toBe("/login"));
  it("keeps the portal and other addresses on their own address", () => {
    expect(accountEntryHref("/signup", "app.tunevio.com", false)).toBe("/signup");
    expect(accountEntryHref("/login", "localhost", false)).toBe("/login");
  });
  it("only ever builds sign-in and signup links", () =>
    expect(accountEntryHref("//evil.com", "tunevio.com", false)).toBe("/login"));
});
