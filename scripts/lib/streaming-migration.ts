// Operator-only Node tooling. Never import this module from an app/server route.
import { createHash } from "node:crypto";
import { parseR2Reference, type R2Reference } from "../../src/lib/storage/media-reference";
import type { MigrationObject, MigrationProof } from "../../src/lib/storage/migration";

export async function digestMediaStream(chunks: AsyncIterable<Uint8Array>, expectedSize: number): Promise<string> {
  const hash = createHash("sha256");
  let size = 0;
  for await (const chunk of chunks) {
    size += chunk.byteLength;
    if (size > expectedSize) throw new Error("Source size exceeds the approved inventory.");
    hash.update(chunk);
  }
  if (size !== expectedSize) throw new Error("Source size differs from the approved inventory.");
  return hash.digest("hex");
}

/** Copy-only: no catalog writes, no deletes and no buffering whole large files. */
export async function copyAndVerifyStream(input: {
  object: MigrationObject;
  authorize: (object: MigrationObject) => Promise<boolean>;
  readSource: () => Promise<AsyncIterable<Uint8Array>>;
  readDestination: (reference: R2Reference) => Promise<AsyncIterable<Uint8Array> | null>;
  writeDestination: (reference: R2Reference, stream: AsyncIterable<Uint8Array>, size: number) => Promise<void>;
  recordProof: (proof: MigrationProof) => Promise<void>;
}): Promise<MigrationProof> {
  const { object } = input;
  const reference = `r2://${object.bucket}/${object.path}`;
  const parsed = parseR2Reference(reference);
  // S3 conditional single PUT supports objects through 5 GiB. Larger files fail closed.
  if (!parsed || !/^[a-f0-9]{64}$/.test(object.sha256) || !Number.isSafeInteger(object.size) || object.size < 1 || object.size > 5 * 1024 ** 3) {
    throw new Error("Invalid migration inventory or unsupported file size.");
  }
  if (!(await input.authorize(object))) throw new Error("Migration source is not authorized.");
  const sourceHash = await digestMediaStream(await input.readSource(), object.size);
  if (sourceHash !== object.sha256) throw new Error("Source changed since inventory; retain its original reference.");
  let destination = await input.readDestination(parsed);
  if (!destination) {
    const hash = createHash("sha256");
    let transferred = 0;
    const source = await input.readSource();
    async function* checkedStream() {
      for await (const chunk of source) {
        transferred += chunk.byteLength;
        if (transferred > object.size) throw new Error("Source changed during transfer.");
        hash.update(chunk);
        yield chunk;
      }
    }
    await input.writeDestination(parsed, checkedStream(), object.size);
    if (transferred !== object.size || hash.digest("hex") !== object.sha256) throw new Error("Source changed during transfer; do not switch references.");
    destination = await input.readDestination(parsed);
  }
  if (!destination || await digestMediaStream(destination, object.size) !== object.sha256) {
    throw new Error("Destination integrity check failed; retain the original reference.");
  }
  const proof = { ...object, reference, verifiedAt: new Date().toISOString() };
  await input.recordProof(proof);
  return proof;
}