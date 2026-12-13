import { describe, expect, it, vi } from "vitest";
import { parseR2Reference, r2ObjectKey } from "./media-reference";
import { R2Storage, r2ConfigFromEnvironment, type R2Config } from "./r2.server";
import { signAuthorizedMedia } from "./storage-provider.server";

const config: R2Config = {
  accountId: "0".repeat(32), bucketName: "test-media", accessKeyId: "test-key",
  secretAccessKey: "test-secret", managementKey: "test-management", gatewayKey: "test-gateway",
  gatewayBase: "https://gateway.example.test",
};
const reference = { bucket: "artist-audio" as const, path: "play/owner/song.mp3" };
function privacyResponse(enabled: boolean, domains: { enabled: boolean }[] = []) {
  return vi.fn<typeof fetch>().mockImplementation(async (input) => {
    const url = String(input);
    return Response.json({ success: true, result: url.endsWith("/managed") ? { enabled } : { domains } });
  });
}

describe("R2 media foundation", () => {
  it("keeps credential-bearing network errors out of diagnostics", async () => {
    const request = vi.fn<typeof fetch>().mockRejectedValue(new Error("request containing sensitive headers"));
    await expect(new R2Storage(config, request).checkConnection()).rejects.toThrow("Unable to reach R2 storage");
  });
  it("preserves existing logical folders and file names", () => {
    const parsed = parseR2Reference("r2://artist-audio/play/owner/My Song.mp3");
    expect(parsed).toEqual({ bucket: "artist-audio", path: "play/owner/My Song.mp3" });
    expect(parsed && r2ObjectKey(parsed)).toBe("artist-audio/play/owner/My Song.mp3");
  });
  it.each([
    "r2://unknown/owner/file", "r2://videos/../file", "r2://videos/owner//file",
    "r2://videos/owner/%2e%2e/file", "r2://videos/owner/%2Ffile", "r2://videos/owner/file?download=1",
    "r2://videos/owner/./file", "r2://videos/owner\\file", "https://example.test/videos/owner/file",
  ])("rejects unsafe or foreign reference %s", (value) => {
    expect(parseR2Reference(value)).toBeNull();
  });
  it("denies anonymous and cross-owner callers before any provider operation", async () => {
    const r2 = new R2Storage(config, privacyResponse(false));
    const read = vi.spyOn(r2, "signAuthorizedRead");
    const legacy = vi.fn();
    for (const caller of [null, "other-user"]) {
      expect(await signAuthorizedMedia({
        reference: "r2://artist-audio/play/owner/song.mp3",
        authorize: async () => caller === "owner", signLegacy: legacy, r2,
      })).toBeNull();
    }
    expect(read).not.toHaveBeenCalled();
    expect(legacy).not.toHaveBeenCalled();
  });
  it("preserves authorized legacy reads without contacting R2", async () => {
    const request = privacyResponse(false);
    const r2 = new R2Storage(config, request);
    const legacy = vi.fn(async () => "legacy-signed-link");
    expect(await signAuthorizedMedia({ reference: "play/owner/song.mp3", authorize: async () => true, signLegacy: legacy, r2 })).toBe("legacy-signed-link");
    expect(legacy).toHaveBeenCalledWith("play/owner/song.mp3");
    expect(request).not.toHaveBeenCalled();
  });
  it("refuses reads and uploads in a publicly accessible bucket", async () => {
    const r2 = new R2Storage(config, privacyResponse(true));
    await expect(r2.signAuthorizedRead(reference)).rejects.toThrow("private media access is not ready");
    await expect(r2.signAuthorizedUpload(reference, "audio/mpeg")).rejects.toThrow("private media access is not ready");
  });
  it("refuses media when any custom domain is public", async () => {
    const r2 = new R2Storage(config, privacyResponse(false, [{ enabled: true }]));
    await expect(r2.signAuthorizedRead(reference)).rejects.toThrow("private media access is not ready");
  });
  it("fails closed when privacy verification is unavailable", async () => {
    const request = vi.fn<typeof fetch>().mockResolvedValue(new Response(null, { status: 403 }));
    await expect(new R2Storage(config, request).signAuthorizedRead(reference)).rejects.toThrow("Unable to verify");
  });
  it.each(["owner", "administrator"])("signs authorized %s reads with a bounded lifetime", async () => {
    const r2 = new R2Storage(config, privacyResponse(false));
    const result = await signAuthorizedMedia({
      reference: "r2://artist-audio/play/owner/song.mp3", authorize: async () => true,
      signLegacy: vi.fn(), r2, expiresIn: 86400,
    });
    expect(result).not.toBeNull();
    const url = new URL(result ?? "");
    expect(url.pathname).toBe("/test-media/artist-audio/play/owner/song.mp3");
    expect(url.searchParams.get("X-Amz-Expires")).toBe("600");
    expect(url.searchParams.get("X-Amz-SignedHeaders")).toBe("host");
  });
  it("binds uploads to their content type and a five-minute lifetime", async () => {
    const r2 = new R2Storage(config, privacyResponse(false));
    const url = new URL(await r2.signAuthorizedUpload(reference, "audio/mpeg"));
    expect(url.searchParams.get("X-Amz-Expires")).toBe("300");
    expect(url.searchParams.get("X-Amz-SignedHeaders")).toBe("content-type;host;if-none-match");
  });
  it("binds a prepared upload to its approved byte length", async () => {
    const r2 = new R2Storage(config, privacyResponse(false));
    const url = new URL(await r2.signAuthorizedUpload(reference, "audio/mpeg", 1048576));
    expect(url.searchParams.get("X-Amz-SignedHeaders")).toBe("content-length;content-type;host;if-none-match");
    const other = new URL(await r2.signAuthorizedUpload(reference, "audio/mpeg", 1048577));
    expect(other.searchParams.get("X-Amz-Signature")).not.toBe(url.searchParams.get("X-Amz-Signature"));
    await expect(r2.signAuthorizedUpload(reference, "audio/mpeg", 0)).rejects.toThrow("Invalid media size");
  });
  it("never chooses the public bucket for private media when private configuration is missing", () => {
    const env = { R2_ACCOUNT_ID: config.accountId, R2_BUCKET_NAME: "public-artwork", R2_ACCESS_KEY_ID: "key", R2_SECRET_ACCESS_KEY: "secret", CLOUDFLARE_API_KEY: "management", LOVABLE_API_KEY: "gateway" };
    expect(() => r2ConfigFromEnvironment(env, "private-media")).toThrow("not fully configured");
    expect(r2ConfigFromEnvironment({ ...env, R2_PRIVATE_BUCKET_NAME: "private-vault" }, "private-media").bucketName).toBe("private-vault");
  });
  it("validates range requests before contacting storage", async () => {
    const request = vi.fn<typeof fetch>();
    await expect(new R2Storage(config, request).readAuthorizedObject(reference, "bytes=0-1,4-5")).rejects.toThrow("Invalid media byte range");
    expect(request).not.toHaveBeenCalled();
  });
  it("rejects HEAD metadata without a measured content length", async () => {
    const request = privacyResponse(false);
    request.mockImplementation(async (input) => {
      if (input instanceof Request) return new Response(null, { headers: { "content-type": "audio/mpeg" } });
      return Response.json({ success: true, result: String(input).endsWith("/managed") ? { enabled: false } : { domains: [] } });
    });
    await expect(new R2Storage(config, request).inspectAuthorizedObject(reference)).rejects.toThrow("metadata");
  });
  it("keeps signed request details out of object-operation failures", async () => {
    const request = privacyResponse(false);
    request.mockImplementation(async (input) => {
      if (input instanceof Request) throw new Error("credential-bearing request details");
      return Response.json({ success: true, result: String(input).endsWith("/managed") ? { enabled: false } : { domains: [] } });
    });
    await expect(new R2Storage(config, request).readAuthorizedObject(reference)).rejects.toThrow("Unable to reach R2 object storage");
  });
  it("does not turn invalid R2 references into legacy fallback reads", async () => {
    const legacy = vi.fn();
    expect(await signAuthorizedMedia({ reference: "r2://videos/../file", authorize: async () => true, signLegacy: legacy, r2: new R2Storage(config) })).toBeNull();
    expect(legacy).not.toHaveBeenCalled();
  });
});