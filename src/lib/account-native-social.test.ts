import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  native: false, available: true, platform: "ios", authenticate: vi.fn(), setSession: vi.fn(), website: vi.fn(),
}));
vi.mock("@capacitor/core", () => ({ Capacitor: {
  getPlatform: () => mocks.platform, isPluginAvailable: () => mocks.available,
} }));
vi.mock("@tunevio/native-auth", () => ({ TunevioAuth: { authenticate: mocks.authenticate } }));
vi.mock("./native-app", () => ({ isNativeApp: () => mocks.native }));
vi.mock("@/integrations/lovable/index", () => ({ lovable: { auth: { signInWithOAuth: mocks.website } } }));
vi.mock("@/integrations/supabase/client", () => ({ supabase: { auth: { setSession: mocks.setSession } } }));
import { signInAccountSocial } from "./account-native-social";

beforeEach(() => {
  vi.clearAllMocks();
  mocks.native = true; mocks.available = true; mocks.platform = "ios";
  mocks.setSession.mockResolvedValue({ error: null });
  mocks.authenticate.mockImplementation(async (request: { callbackUrl: string }) => ({
    url: request.callbackUrl + "#access_token=test-access&refresh_token=test-refresh",
  }));
});

describe("separate native and website social authentication", () => {
  it.each(["apple", "google"] as const)("%s restores the same auth session without invoking website navigation", async provider => {
    expect(await signInAccountSocial(provider)).toEqual({ error: null });
    expect(mocks.authenticate).toHaveBeenCalledOnce();
    expect(mocks.setSession).toHaveBeenCalledWith({ access_token: "test-access", refresh_token: "test-refresh" });
    expect(mocks.website).not.toHaveBeenCalled();
  });
  it("preserves the existing website helper and same-origin login destination", async () => {
    mocks.native = false;
    vi.stubGlobal("window", { location: { origin: "https://tunevio.com" } });
    mocks.website.mockResolvedValue({ redirected: true, error: null });
    try {
      expect(await signInAccountSocial("google")).toEqual({ redirected: true, error: null });
      expect(mocks.website).toHaveBeenCalledWith("google", { redirect_uri: "https://tunevio.com/login" });
      expect(mocks.authenticate).not.toHaveBeenCalled();
    } finally { vi.unstubAllGlobals(); }
  });
  it("old binaries cannot fall back to the external browser", async () => {
    mocks.available = false;
    await expect(signInAccountSocial("apple")).rejects.toThrow("update Tunevio");
    expect(mocks.website).not.toHaveBeenCalled();
    expect(mocks.setSession).not.toHaveBeenCalled();
  });
  it("cancellation changes no session and permits a retry", async () => {
    mocks.authenticate.mockRejectedValueOnce(new Error("Sign-in was cancelled."));
    await expect(signInAccountSocial("apple")).rejects.toThrow("cancelled");
    expect(mocks.setSession).not.toHaveBeenCalled();
    await expect(signInAccountSocial("apple")).resolves.toEqual({ error: null });
  });
  it("a forged callback cannot set a session", async () => {
    mocks.authenticate.mockResolvedValueOnce({ url: "https://evil.test/#access_token=x&refresh_token=y" });
    await expect(signInAccountSocial("google")).rejects.toThrow("invalid app callback");
    expect(mocks.setSession).not.toHaveBeenCalled();
  });
  it("concurrent requests cannot mix pending sign-in identities", async () => {
    let release: (() => void) | undefined;
    mocks.authenticate.mockImplementationOnce((request: { callbackUrl: string }) => new Promise(resolve => {
      release = () => resolve({ url: request.callbackUrl + "#access_token=x&refresh_token=y" });
    }));
    const first = signInAccountSocial("apple");
    await expect(signInAccountSocial("google")).rejects.toThrow("already in progress");
    release?.();
    await first;
    expect(mocks.authenticate).toHaveBeenCalledOnce();
  });
  it("a failed token exchange is not reported as authenticated", async () => {
    mocks.setSession.mockResolvedValueOnce({ error: new Error("invalid token") });
    await expect(signInAccountSocial("apple")).rejects.toThrow("Unable to establish");
  });
});