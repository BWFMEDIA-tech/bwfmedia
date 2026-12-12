import { cpSync, rmSync } from 'node:fs';

/** Replace installed copies before copying, since Bun may hardlink local dependencies. */
export function refreshNativePackage(source: string, destination: string) {
  rmSync(destination, { recursive: true, force: true });
  cpSync(source, destination, { recursive: true });
}