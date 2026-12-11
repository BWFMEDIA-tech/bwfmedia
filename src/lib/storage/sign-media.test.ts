import { describe, expect, it, vi } from "vitest";
import { mediaIdentity, mediaObjectPath } from "./media-reference";
import { signApprovedMedia } from "./sign-media.server";

describe("provider-aware media reads", () => {
  it("keeps legacy and R2 identities separate even at the same object key", () => {
    const legacy = "play/owner/song.mp3";
    const r2 = `r2://artist-audio/${legacy}`;
    expect(mediaIdentity(r2, "artist-audio")).toBe(r2);
    expect(mediaIdentity(`https://old.test/storage/v1/object/sign/artist-audio/${legacy}?token=expired`, "artist-audio")).toBe(legacy);
    expect(mediaObjectPath(r2, "artist-audio")).toBe(legacy);
    expect(mediaIdentity(r2, "artist-audio")).not.toBe(mediaIdentity(legacy, "artist-audio"));
  });
  it.each(["r2://videos/owner/file", "r2://artist-audio/play/owner/../secret", "r2://artist-audio/play/owner/%2Fsecret", "https://foreign.test/file", "r2://artist-audio/play/owner/file?token=x"])("rejects invalid audio identity %s", (value) => {
    expect(mediaIdentity(value, "artist-audio")).toBeNull();
  });
  it("batches legacy media separately and caps R2 URLs at ten minutes", async () => {
    const legacy = vi.fn(async () => ({ "owner/legacy.mp4": "legacy-link" }));
    const r2 = vi.fn(async () => "r2-link");
    const reference = "r2://videos/owner/new.mp4";
    expect(await signApprovedMedia({ bucket: "videos", references: ["owner/legacy.mp4", reference], expiresIn: 3600, signLegacy: legacy, signR2: r2 })).toEqual({ "owner/legacy.mp4": "legacy-link", [reference]: "r2-link" });
    expect(legacy).toHaveBeenCalledWith(["owner/legacy.mp4"]);
    expect(r2).toHaveBeenCalledWith(reference, 600);
  });
  it("does not fall back to legacy storage when an R2 read fails", async () => {
    const legacy = vi.fn();
    const reference = "r2://videos/owner/new.mp4";
    expect(await signApprovedMedia({ bucket: "videos", references: [reference], expiresIn: 600, signLegacy: legacy, signR2: vi.fn(async () => { throw new Error("Unavailable"); }) })).toEqual({ [reference]: null });
    expect(legacy).not.toHaveBeenCalled();
  });
  it("does not send malformed or wrong-bucket R2 keys to either signer", async () => {
    const legacy = vi.fn();
    const r2 = vi.fn();
    await signApprovedMedia({ bucket: "videos", references: ["r2://avatars/owner/private.png", "r2://videos/../secret"], expiresIn: 600, signLegacy: legacy, signR2: r2 });
    expect(legacy).not.toHaveBeenCalled();
    expect(r2).not.toHaveBeenCalled();
  });
});