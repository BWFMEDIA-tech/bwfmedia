import { linkSync, mkdirSync, mkdtempSync, readFileSync, rmSync, statSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { refreshNativePackage } from '../../scripts/ios/refresh-package';

describe('native package refresh', () => {
  for (const kind of ['hardlink', 'symlink', 'cached-copy'] as const) {
    it(`refreshes a ${kind} installation without damaging the source`, () => {
      const root = mkdtempSync(join(tmpdir(), 'tunevio-native-refresh-'));
      try {
        const source = join(root, 'source');
        const destination = join(root, 'installed');
        mkdirSync(source);
        writeFileSync(join(source, 'package.json'), '{"version":"1.0.3"}');
        if (kind === 'symlink') {
          symlinkSync(source, destination, 'dir');
        } else {
          mkdirSync(destination);
          if (kind === 'hardlink') linkSync(join(source, 'package.json'), join(destination, 'package.json'));
          else writeFileSync(join(destination, 'package.json'), '{"version":"1.0.2"}');
        }
        refreshNativePackage(source, destination);
        expect(readFileSync(join(source, 'package.json'), 'utf8')).toBe('{"version":"1.0.3"}');
        expect(readFileSync(join(destination, 'package.json'), 'utf8')).toBe('{"version":"1.0.3"}');
        expect(statSync(join(destination, 'package.json')).ino).not.toBe(statSync(join(source, 'package.json')).ino);
        refreshNativePackage(source, destination);
        expect(readFileSync(join(destination, 'package.json'), 'utf8')).toBe('{"version":"1.0.3"}');
      } finally {
        rmSync(root, { recursive: true, force: true });
      }
    });
  }
});