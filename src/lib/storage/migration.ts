import { parseR2Reference, type MediaBucket, type R2Reference } from "./media-reference";

export type MigrationObject = { bucket: MediaBucket; path: string; size: number; sha256: string };
export type MigrationProof = MigrationObject & { reference: string; verifiedAt: string };

export async function sha256(bytes: Uint8Array): Promise<string> {
  const digest = await crypto.subtle.digest("SHA-256", bytes as BufferSource);
  return Array.from(new Uint8Array(digest), (b) => b.toString(16).padStart(2, "0")).join("");
}

/** An operator must inventory and authorize this exact source before calling.
 * Small, independently resumable objects only; larger files need streaming/multipart.
 * This helper never deletes a source or updates catalog fields.
 */
export async function copyAndVerifyMedia(input: {
  object: MigrationObject;
  authorize: (object: MigrationObject) => Promise<boolean>;
  readSource: () => Promise<Uint8Array>;
  readDestination: (reference: R2Reference) => Promise<Uint8Array | null>;
  writeDestination: (reference: R2Reference, bytes: Uint8Array) => Promise<void>;
  recordProof: (proof: MigrationProof) => Promise<void>;
}): Promise<MigrationProof> {
  const { object } = input;
  const reference = `r2://${object.bucket}/${object.path}`;
  const parsed = parseR2Reference(reference);
  if (!parsed || !/^[a-f0-9]{64}$/.test(object.sha256) || !Number.isSafeInteger(object.size) || object.size < 1 || object.size > 64 * 1024 * 1024) {
    throw new Error("Invalid or oversized migration object; streaming migration required for files over 64 MB.");
  }
  if (!(await input.authorize(object))) throw new Error("Migration source is not authorized.");
  const source = await input.readSource();
  if (source.byteLength !== object.size || await sha256(source) !== object.sha256) throw new Error("Source changed since inventory; do not switch its reference.");
  let destination = await input.readDestination(parsed);
  if (!destination) {
    await input.writeDestination(parsed, source);
    destination = await input.readDestination(parsed);
  }
  if (!destination || destination.byteLength !== object.size || await sha256(destination) !== object.sha256) {
    throw new Error("R2 copy integrity check failed; keep the original reference.");
  }
  const proof = { ...object, reference, verifiedAt: new Date().toISOString() };
  await input.recordProof(proof);
  return proof;
}