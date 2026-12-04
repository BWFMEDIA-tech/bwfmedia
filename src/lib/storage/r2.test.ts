import { describe, expect, it, vi } from "vitest";
import { parseR2Reference, r2ObjectKey } from "./media-reference";
import { R2Storage, type R2Config } from "./r2.server";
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
    expect(url.searchParams.get("X-Amz-SignedHeaders")).toBe("content-type;host");
  });
  it("does not turn invalid R2 references into legacy fallback reads", async () => {
    const legacy = vi.fn();
    expect(await signAuthorizedMedia({ reference: "r2://videos/../file", authorize: async () => true, signLegacy: legacy, r2: new R2Storage(config) })).toBeNull();
    expect(legacy).not.toHaveBeenCalled();
  });
});