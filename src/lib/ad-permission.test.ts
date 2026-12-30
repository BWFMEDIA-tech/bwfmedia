import { describe, expect, it } from "vitest";
import { artistSignupEventId, serverPermitsAds } from "./ad-permission";

describe("ad measurement permission", () => {
  it("allows United States visitors", () => {
    expect(serverPermitsAds({ country: "US", globalPrivacyControl: false })).toBe(true);
  });

  it.each(["DE", "FR", "GB", "CH", "CA", "IE"])("stays off for visitors in %s", (country) => {
    expect(serverPermitsAds({ country, globalPrivacyControl: false })).toBe(false);
  });

  it.each([null, undefined, "", "XX", "T1", "usa"])("stays off when the location is unknown (%s)", (country) => {
    expect(serverPermitsAds({ country, globalPrivacyControl: false })).toBe(false);
  });

  it("stays off when the browser sends a do-not-track privacy signal", () => {
    expect(serverPermitsAds({ country: "US", globalPrivacyControl: true })).toBe(false);
  });

  it("uses one event ID per account", () => {
    expect(artistSignupEventId("abc")).toBe("artist-signup-abc");
  });
});
