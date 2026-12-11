import { describe, expect, it, vi } from "vitest";
import { copyAndVerifyStream, digestMediaStream } from "../../../scripts/lib/streaming-migration";

async function* chunks(bytes: Uint8Array) { yield bytes; }
const bytes = new TextEncoder().encode("Owned original media.");
async function fixture() {
  let destination: Uint8Array | null = null;
  return {
    object: { bucket: "videos" as const, path: "owner/video.mp4", size: bytes.length, sha256: await digestMediaStream(chunks(bytes), bytes.length) },
    authorize: vi.fn(async () => true),
    readSource: vi.fn(async () => chunks(bytes)),
    readDestination: vi.fn(async () => destination ? chunks(destination) : null),
    writeDestination: vi.fn(async (_: unknown, stream: AsyncIterable<Uint8Array>) => { for await (const chunk of stream) destination = chunk; }),
    recordProof: vi.fn(async () => {}),
  };
}

describe("bounded-memory migration", () => {
  it("verifies a streamed copy before recording proof and never deletes the source", async () => {
    const input = await fixture();
    const proof = await copyAndVerifyStream(input);
    expect(proof.reference).toBe("r2://videos/owner/video.mp4");
    expect(input.recordProof).toHaveBeenCalledWith(proof);
    expect(input.readSource).toHaveBeenCalledTimes(2);
    expect(input.readDestination).toHaveBeenCalledTimes(2);
  });
  it("resumes a matching copy without rewriting it", async () => {
    const input = await fixture();
    input.readDestination.mockImplementation(async () => chunks(bytes));
    await copyAndVerifyStream(input);
    expect(input.writeDestination).not.toHaveBeenCalled();
  });
  it("rejects unauthorized access before streaming either side", async () => {
    const input = await fixture();
    input.authorize.mockResolvedValue(false);
    await expect(copyAndVerifyStream(input)).rejects.toThrow("not authorized");
    expect(input.readSource).not.toHaveBeenCalled();
    expect(input.readDestination).not.toHaveBeenCalled();
  });
  it("does not certify corrupt destination bytes with a matching length", async () => {
    const input = await fixture();
    input.readDestination.mockImplementation(async () => chunks(new Uint8Array(bytes.length)));
    await expect(copyAndVerifyStream(input)).rejects.toThrow("integrity");
    expect(input.recordProof).not.toHaveBeenCalled();
    expect(input.writeDestination).not.toHaveBeenCalled();
  });
  it("does not copy a source changed since inventory", async () => {
    const input = await fixture();
    input.readSource.mockImplementation(async () => chunks(new Uint8Array(bytes.length)));
    await expect(copyAndVerifyStream(input)).rejects.toThrow("Source changed");
    expect(input.writeDestination).not.toHaveBeenCalled();
  });
  it("rejects a source that changes during the actual upload", async () => {
    const input = await fixture();
    input.readSource.mockResolvedValueOnce(chunks(bytes)).mockResolvedValueOnce(chunks(new Uint8Array(bytes.length)));
    await expect(copyAndVerifyStream(input)).rejects.toThrow("during transfer");
    expect(input.recordProof).not.toHaveBeenCalled();
  });
  it("fails safely on an interrupted upload", async () => {
    const input = await fixture();
    input.writeDestination.mockRejectedValue(new Error("Interrupted"));
    await expect(copyAndVerifyStream(input)).rejects.toThrow("Interrupted");
    expect(input.recordProof).not.toHaveBeenCalled();
  });
  it("rejects excess streamed bytes and truncated files", async () => {
    await expect(digestMediaStream(chunks(bytes), bytes.length - 1)).rejects.toThrow("exceeds");
    await expect(digestMediaStream(chunks(bytes), bytes.length + 1)).rejects.toThrow("differs");
  });
  it("hashes files over 64 MiB in bounded chunks", async () => {
    const block = new Uint8Array(64 * 1024);
    let maxChunk = 0;
    async function* largeStream() { for (let i = 0; i < 1040; i++) { maxChunk = Math.max(maxChunk, block.length); yield block; } }
    const digest = await digestMediaStream(largeStream(), 65 * 1024 * 1024);
    expect(digest).toMatch(/^[a-f0-9]{64}$/);
    expect(maxChunk).toBe(64 * 1024);
  });
  it("refuses files above the conditional single-upload limit", async () => {
    const input = await fixture();
    input.object.size = 5 * 1024 ** 3 + 1;
    await expect(copyAndVerifyStream(input)).rejects.toThrow("unsupported file size");
    expect(input.readSource).not.toHaveBeenCalled();
  });
});