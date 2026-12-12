/** A fresh, unguessable callback path binds the managed broker return to one app request. */
export function nativeOAuthRequest(provider: "apple" | "google", requestId: string) {
  if (!/^[a-f0-9]{64}$/.test(requestId)) throw new Error("Invalid sign-in request");
  const callbackUrl = `https://tunevio.com/auth/native/${requestId}`;
  const url = new URL("https://tunevio.com/~oauth/initiate");
  url.search = new URLSearchParams({ provider, redirect_uri: callbackUrl, state: requestId }).toString();
  return { url: url.href, callbackUrl };
}

/** Only the active HTTPS callback may supply session tokens. Never accept query-string tokens. */
export function nativeOAuthTokens(raw: string, expectedCallback: string) {
  const actual = new URL(raw);
  const expected = new URL(expectedCallback);
  if (expected.origin !== "https://tunevio.com" ||
      !/^\/auth\/native\/[a-f0-9]{64}$/.test(expected.pathname) ||
      actual.origin !== expected.origin || actual.pathname !== expected.pathname ||
      actual.username || actual.password || actual.search || expected.search || expected.hash) {
    throw new Error("Sign-in returned an invalid app callback");
  }
  const params = new URLSearchParams(actual.hash.slice(1));
  if (params.has("error")) throw new Error("Sign-in did not complete. Please try again.");
  const state = params.get("state");
  if (state && state !== expected.pathname.split("/").at(-1)) throw new Error("Sign-in state did not match");
  const access_token = params.get("access_token");
  const refresh_token = params.get("refresh_token");
  if (params.getAll("access_token").length !== 1 || params.getAll("refresh_token").length !== 1 ||
      !access_token || !refresh_token || access_token.length > 16384 || refresh_token.length > 16384) {
    throw new Error("Sign-in did not return a session. Please try again or use email sign-in.");
  }
  return { access_token, refresh_token };
}

export const nativeAuthAssociation = {
  webcredentials: { apps: ["6V4844R2VV.com.tunevio.app"] },
  applinks: { details: [{ appIDs: ["6V4844R2VV.com.tunevio.app"], components: [{ "/": "/auth/native/*" }] }] },
};