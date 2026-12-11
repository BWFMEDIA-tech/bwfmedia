import { parseR2Reference } from "./media-reference";
import type { R2Storage } from "./r2.server";

/** Future integration seam: keep each existing exact-reference authorization check.
 * No public RPC, automatic copying, or provider fallback for failed R2 authorization.
 */
export async function signAuthorizedMedia(input: {
  reference: string;
  authorize: (reference: string) => Promise<boolean>;
  signLegacy: (reference: string) => Promise<string | null>;
  r2: R2Storage;
  expiresIn?: number;
}): Promise<string | null> {
  if (!(await input.authorize(input.reference))) return null;
  if (!input.reference.startsWith("r2:")) return input.signLegacy(input.reference);
  const reference = parseR2Reference(input.reference);
  if (!reference) return null;
  return input.r2.signAuthorizedRead(reference, input.expiresIn ?? 600);
}