// Copy-only operator command. Sources must be downloaded with authorized access
// and staged beneath /tmp/tunevio-r2-migration before approving the manifest.
import { createReadStream } from "node:fs";
import { appendFile, readFile, realpath } from "node:fs/promises";
import { resolve, sep } from "node:path";
import { Readable } from "node:stream";
import { z } from "zod";
import { copyAndVerifyStream, digestMediaStream } from "./lib/streaming-migration";
import { MEDIA_BUCKETS, parseR2Reference } from "../src/lib/storage/media-reference";
import { R2Storage, r2ConfigFromEnvironment } from "../src/lib/storage/r2.server";

const root = "/tmp/tunevio-r2-migration";
const manifestSchema = z.object({
  approved: z.literal(true),
  objects: z.array(z.object({
    bucket: z.enum(MEDIA_BUCKETS), path: z.string().min(1).max(1024),
    ownerId: z.string().uuid(), sourceFile: z.string().min(1),
    size: z.number().int().positive().max(5 * 1024 ** 3),
    sha256: z.string().regex(/^[a-f0-9]{64}$/),
    contentType: z.string().regex(/^[a-z0-9.+-]+\/[a-z0-9.+-]+$/i),
  })).min(1).max(1000),
});

async function stagedPath(path: string): Promise<string> {
  const actual = await realpath(resolve(path));
  if (!actual.startsWith(`${root}${sep}`)) throw new Error("Files must be staged in the migration directory.");
  return actual;
}

async function* responseChunks(response: Response) {
  if (!response.body) throw new Error("Missing destination bytes.");
  const reader = response.body.getReader();
  try {
    while (true) {
      const next = await reader.read();
      if (next.done) return;
      yield next.value;
    }
  } finally { reader.releaseLock(); }
}

async function main() {
  const args = process.argv.slice(2);
  const manifestArg = args[args.indexOf("--manifest") + 1];
  if (!args.includes("--manifest") || !manifestArg) throw new Error("An approved manifest is required.");
  const copying = args.includes("--copy"); // Default is read-only validation.
  const manifestPath = await stagedPath(manifestArg);
  const manifest = manifestSchema.parse(JSON.parse(await readFile(manifestPath, "utf8")));
  const objects = [];
  const keys = new Set<string>();
  // Validate all ownership/path/hash entries before making any R2 request.
  for (const object of manifest.objects) {
    const reference = parseR2Reference(`r2://${object.bucket}/${object.path}`);
    const prefix = object.bucket === "artist-audio" ? `play/${object.ownerId}/` : `${object.ownerId}/`;
    if (!reference || !object.path.startsWith(prefix) || keys.has(`${object.bucket}/${object.path}`)) throw new Error("Inventory ownership or object identity is invalid.");
    keys.add(`${object.bucket}/${object.path}`);
    const sourceFile = await stagedPath(object.sourceFile);
    if (await digestMediaStream(createReadStream(sourceFile, { highWaterMark: 64 * 1024 }), object.size) !== object.sha256) throw new Error("Staged source differs from approved inventory.");
    objects.push({ ...object, sourceFile });
  }
  console.log(`Validated ${objects.length} approved source files. Original references remain unchanged.`);
  if (!copying) { console.log("Read-only validation complete; no R2 writes."); return; }
  const storage = new R2Storage(r2ConfigFromEnvironment(process.env, "private-media"));
  if (!(await storage.checkPrivacy()).privateMediaReady) throw new Error("Private R2 access is unavailable.");
  const proofPath = `${manifestPath}.verified.jsonl`;
  for (const object of objects) {
    await copyAndVerifyStream({
      object: { bucket: object.bucket, path: object.path, size: object.size, sha256: object.sha256 },
      authorize: async () => manifest.approved === true,
      readSource: async () => createReadStream(object.sourceFile, { highWaterMark: 64 * 1024 }),
      readDestination: async (reference) => {
        try { return responseChunks(await storage.readAuthorizedObject(reference)); }
        catch (error) {
          if (error instanceof Error && error.message === "R2 object operation failed (404)") return null;
          throw error;
        }
      },
      writeDestination: async (reference, chunks, size) => {
        const url = await storage.signAuthorizedUpload(reference, object.contentType);
        const body = Readable.toWeb(Readable.from(chunks)) as ReadableStream<Uint8Array>;
        const response = await fetch(url, {
          method: "PUT", headers: { "Content-Type": object.contentType, "If-None-Match": "*", "Content-Length": String(size) },
          body, duplex: "half", signal: AbortSignal.timeout(15 * 60 * 1000),
        } as RequestInit & { duplex: "half" });
        if (!response.ok) throw new Error("Conditional R2 copy failed; no references changed.");
      },
      recordProof: async (proof) => { await appendFile(proofPath, JSON.stringify({ ...proof, ownerId: object.ownerId }) + "\n", { mode: 0o600 }); },
    });
  }
  console.log(`Verified ${objects.length} R2 copies by byte count and SHA-256. No originals deleted or catalog references changed.`);
}

main().catch(() => {
  // Never print raw SDK errors, source paths, manifests, URLs or credentials.
  console.error("Migration did not complete. Retain original references and review the approved inventory, staged files and private R2 access.");
  process.exitCode = 1;
});