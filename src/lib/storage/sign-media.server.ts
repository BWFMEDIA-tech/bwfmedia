import { mediaIdentity, type MediaBucket } from "./media-reference";

/** Internal only: callers must first authorize every exact provider identity. */
export async function signApprovedMedia(input: {
  bucket: MediaBucket;
  references: string[];
  expiresIn: number;
  signLegacy: (paths: string[]) => Promise<Record<string, string | null>>;
  signR2?: (reference: string, expiresIn: number) => Promise<string>;
}): Promise<Record<string, string | null>> {
  const results: Record<string, string | null> = {};
  const legacy = new Set<string>();
  const r2 = new Set<string>();
  for (const value of input.references) {
    results[value] = null;
    const identity = mediaIdentity(value, input.bucket);
    if (!identity) continue;
    (identity.startsWith("r2:") ? r2 : legacy).add(identity);
  }
  if (legacy.size) {
    // Preserve provider batching and resized legacy artwork.
    const signed = await input.signLegacy([...legacy]);
    for (const value of input.references) {
      const identity = mediaIdentity(value, input.bucket);
      if (identity && legacy.has(identity)) results[value] = signed[identity] ?? null;
    }
  }
  if (!r2.size) return results; // No R2 configuration needed for legacy users.
  let signR2 = input.signR2;
  if (!signR2) {
    const { R2Storage, r2ConfigFromEnvironment } = await import("./r2.server");
    const { parseR2Reference } = await import("./media-reference");
    const storage = new R2Storage(r2ConfigFromEnvironment(process.env, "private-media"));
    signR2 = async (value, lifetime) => {
      const reference = parseR2Reference(value);
      if (!reference) throw new Error("Invalid media reference");
      return storage.signAuthorizedRead(reference, lifetime);
    };
  }
  // Bound concurrent privacy checks/signing. Never fall back to the other provider.
  const references = [...r2];
  for (let offset = 0; offset < references.length; offset += 5) {
    const signer = signR2;
    await Promise.all(references.slice(offset, offset + 5).map(async (reference) => {
      try { results[reference] = await signer(reference, Math.min(input.expiresIn, 600)); }
      catch { results[reference] = null; }
    }));
  }
  return results;
}