import { describe, expect, it, vi } from "vitest";
import { copyAndVerifyMedia, sha256 } from "./migration";

const bytes = new TextEncoder().encode("Original media bytes");
async function setup() {
  let destination: Uint8Array | null = null;
  const recordProof = vi.fn(async () => {});
  const writeDestination = vi.fn(async (_: unknown, data: Uint8Array) => { destination = data; });
  return { object: { bucket: "artist-audio" as const, path: "play/owner/song.mp3", size: bytes.length, sha256: await sha256(bytes) },
    authorize: vi.fn(async () => true), readSource: vi.fn(async () => bytes), readDestination: vi.fn(async () => destination), writeDestination, recordProof };
}

describe("media migration integrity", () => {
  it("records proof only after byte count and SHA-256 match on readback", async () => {
    const input = await setup();
    const proof = await copyAndVerifyMedia(input);
    expect(proof.reference).toBe("r2://artist-audio/play/owner/song.mp3");
    expect(proof.sha256).toBe(await sha256(bytes));
    expect(input.recordProof).toHaveBeenCalledWith(proof);
    expect(input.readDestination).toHaveBeenCalledTimes(2);
  });
  it("resumes a matching existing copy without overwriting it", async () => {
    const input = await setup();
    input.readDestination.mockResolvedValue(bytes);
    await copyAndVerifyMedia(input);
    expect(input.writeDestination).not.toHaveBeenCalled();
  });
  it("does not record proof for a corrupt destination even if sizes match", async () => {
    const input = await setup();
    input.readDestination.mockResolvedValue(new Uint8Array(bytes.length));
    await expect(copyAndVerifyMedia(input)).rejects.toThrow("integrity");
    expect(input.writeDestination).not.toHaveBeenCalled();
    expect(input.recordProof).not.toHaveBeenCalled();
  });
  it("does not copy a source changed after inventory", async () => {
    const input = await setup();
    input.readSource.mockResolvedValue(new Uint8Array(bytes.length));
    await expect(copyAndVerifyMedia(input)).rejects.toThrow("Source changed");
    expect(input.writeDestination).not.toHaveBeenCalled();
    expect(input.recordProof).not.toHaveBeenCalled();
  });
  it("rejects unauthorized source access before any media I/O", async () => {
    const input = await setup();
    input.authorize.mockResolvedValue(false);
    await expect(copyAndVerifyMedia(input)).rejects.toThrow("not authorized");
    expect(input.readSource).not.toHaveBeenCalled();
    expect(input.writeDestination).not.toHaveBeenCalled();
  });
  it("fails safely on interrupted writes and never marks the object verified", async () => {
    const input = await setup();
    input.writeDestination.mockRejectedValue(new Error("Upload interrupted"));
    await expect(copyAndVerifyMedia(input)).rejects.toThrow("interrupted");
    expect(input.recordProof).not.toHaveBeenCalled();
  });
  it("requires streaming for large media rather than buffering arbitrary-sized files", async () => {
    const input = await setup();
    input.object.size = 64 * 1024 * 1024 + 1;
    await expect(copyAndVerifyMedia(input)).rejects.toThrow("streaming");
    expect(input.readSource).not.toHaveBeenCalled();
  });
});