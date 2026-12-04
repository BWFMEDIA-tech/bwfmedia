import { describe, expect, it, vi } from "vitest";
import { authorizeMediaUpload, mediaUploadInput, uploadReference, validateMediaUpload, verifyUploadedMetadata, type UploadAccess } from "./upload-policy";

const owner = "00000000-0000-4000-8000-000000000001";
const id = "00000000-0000-4000-8000-000000000002";
const song = { bucket: "artist-audio" as const, filename: "Song.mp3", contentType: "audio/mpeg", size: 1000 };
const access = (): UploadAccess => ({ hasRole: vi.fn(async () => false), checkSongs: vi.fn(async () => {}), checkVideos: vi.fn(async () => {}), canManageEvents: vi.fn(async () => false) });

describe("R2 upload acceptance", () => {
  it("generates owner-scoped immutable paths without accepting a caller's chosen key", () => {
    expect(uploadReference(song, owner, id)).toEqual({ bucket: "artist-audio", path: `play/${owner}/r2-${id}-Song.mp3` });
    expect(mediaUploadInput.parse({ ...song, path: "other-user/song.mp3" })).not.toHaveProperty("path");
  });
  it("preserves the profile audio screen's 50 MB maximum", () => {
    expect(() => validateMediaUpload({ ...song, size: 50 * 1024 * 1024 })).not.toThrow();
    expect(() => validateMediaUpload({ ...song, size: 50 * 1024 * 1024 + 1 })).toThrow("limit");
  });
  it("requires the existing song allowance check and rejects listener/Starter denials", async () => {
    for (const message of ["Listener accounts cannot upload tracks", "5-song upload limit"]) {
      const a = access();
      a.checkSongs = vi.fn(async () => { throw new Error(message); });
      await expect(authorizeMediaUpload(song, a)).rejects.toThrow(message);
    }
  });
  it("requires the existing monthly two-video allowance check", async () => {
    const a = access();
    a.checkVideos = vi.fn(async () => { throw new Error("2 videos per month"); });
    await expect(authorizeMediaUpload({ ...song, bucket: "videos", contentType: "video/mp4" }, a)).rejects.toThrow("2 videos per month");
  });
  it("prevents normal artists from uploading administrator announcements", async () => {
    await expect(authorizeMediaUpload({ ...song, bucket: "announcement-media" }, access())).rejects.toThrow("Administrator");
    const a = access();
    a.hasRole = vi.fn(async (role) => role === "admin");
    await expect(authorizeMediaUpload({ ...song, bucket: "announcement-media" }, a)).resolves.toBeUndefined();
  });
  it("requires event management permission for flyers", async () => {
    await expect(authorizeMediaUpload({ ...song, bucket: "event-flyers", contentType: "image/jpeg" }, access())).rejects.toThrow("Event management");
  });
  it("does not accept executable or SVG uploads under an image category", () => {
    for (const contentType of ["application/javascript", "image/svg+xml"]) expect(() => validateMediaUpload({ ...song, bucket: "avatars", contentType })).toThrow("type");
  });
  it("verifies actual uploaded bytes and type rather than trusting client claims", () => {
    expect(() => verifyUploadedMetadata(song, { size: 999, contentType: "audio/mpeg" })).toThrow("verification");
    expect(() => verifyUploadedMetadata(song, { size: 1000, contentType: "text/html" })).toThrow("verification");
    expect(() => verifyUploadedMetadata(song, { size: 1000, contentType: "audio/mpeg" })).not.toThrow();
  });
});