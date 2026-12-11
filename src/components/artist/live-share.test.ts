import { describe, expect, it } from "vitest";
import { liveShareDetails } from "./live-share";

describe("live profile sharing", () => {
  it("uses the existing public artist profile on the production domain", () => {
    expect(liveShareDetails("artist-123", "Artist", "Live").url).toBe("https://tunevio.com/artist/artist-123");
  });
  it("preserves real titles and links in text messages", () => {
    const details = liveShareDetails("artist-123", "A & B", "Music #1 🎵");
    expect(decodeURIComponent(details.sms.split("body=")[1] ?? "")).toBe(details.text);
    expect(details.text).toContain("Music #1 🎵");
  });
  it("encodes an email subject and body without allowing injected recipients", () => {
    const details = liveShareDetails("artist-123", "A&bcc=other", "Live");
    expect(details.email).toContain("A%26bcc%3Dother");
    expect(new URLSearchParams(details.email.split("?")[1]).get("body")).toBe(details.text);
  });
});