import { describe, expect, it } from "vitest";
import config from "../../capacitor.config";
import { nativeAuthAssociation, nativeOAuthRequest, nativeOAuthTokens } from "./native-auth-policy";

const id = "a".repeat(64);
const callback = `https://tunevio.com/auth/native/${id}`;
const fragment = "#access_token=test-access&refresh_token=test-refresh";

describe("native managed OAuth boundaries", () => {
  it.each(["apple", "google"] as const)("starts %s through the existing broker with a request-bound HTTPS app return", provider => {
    const request = nativeOAuthRequest(provider, id);
    const url = new URL(request.url);
    expect(url.origin + url.pathname).toBe("https://tunevio.com/~oauth/initiate");
    expect(url.searchParams.get("provider")).toBe(provider);
    expect(url.searchParams.get("state")).toBe(id);
    expect(url.searchParams.get("redirect_uri")).toBe(callback);
    expect(request.callbackUrl).toBe(callback);
  });
  it("rejects a predictable or malformed request identifier", () => {
    expect(() => nativeOAuthRequest("apple", "short")).toThrow();
  });
  it("accepts only the two session credentials from the active callback", () => {
    expect(nativeOAuthTokens(callback + fragment + "&provider_token=not-forwarded", callback)).toEqual({
      access_token: "test-access", refresh_token: "test-refresh",
    });
  });
  it.each([
    `https://evil.test/auth/native/${id}`, `http://tunevio.com/auth/native/${id}`,
    `https://tunevio.com/auth/native/${"b".repeat(64)}`, `https://user@tunevio.com/auth/native/${id}`,
    `https://tunevio.com:8443/auth/native/${id}`, callback + "?access_token=untrusted",
  ])("rejects a callback outside the pending app request: %s", url => {
    expect(() => nativeOAuthTokens(url + fragment, callback)).toThrow();
  });
  it("rejects mismatched state even with the right callback path", () => {
    expect(() => nativeOAuthTokens(callback + fragment + "&state=other", callback)).toThrow();
  });
  it.each(["", "#access_token=one", "#access_token=one&refresh_token=two&access_token=three", "#error=access_denied"])("rejects incomplete, ambiguous and denied responses: %s", hash => {
    expect(() => nativeOAuthTokens(callback + hash, callback)).toThrow();
  });
  it("associates only Tunevio's installed bundle and narrow native callback paths", () => {
    expect(nativeAuthAssociation.webcredentials.apps).toEqual(["6V4844R2VV.com.tunevio.app"]);
    expect(nativeAuthAssociation.applinks.details[0]?.components).toEqual([{ "/": "/auth/native/*" }]);
  });
  it("does not navigate the main webview to provider sites or log token bridge traffic", () => {
    expect(config.server?.allowNavigation).toEqual(["tunevio.com", "www.tunevio.com"]);
    expect(config.loggingBehavior).toBe("none");
  });
});