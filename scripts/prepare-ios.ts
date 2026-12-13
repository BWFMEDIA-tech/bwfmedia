import { existsSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { refreshNativePackage } from './ios/refresh-package';
const run = (command: string, args: string[]) => {
  const result = spawnSync(command, args, { stdio: 'inherit' });
  if (result.status !== 0) throw new Error(`${command} failed`);
};
// Local file dependencies can remain cached after editing Swift sources.
refreshNativePackage('native/tunevio-audio', 'node_modules/@tunevio/native-audio-session');
refreshNativePackage('native/tunevio-auth', 'node_modules/@tunevio/native-auth');
if (!existsSync('ios/App/App.xcodeproj')) run('bunx', ['cap', 'add', 'ios', '--packagemanager', 'SPM']);
run('bunx', ['cap', 'sync', 'ios']);
run('python3', ['scripts/configure-ios.py']);
// Run after native creation/sync so a fresh Capacitor project cannot ship its placeholder.
run('python3', ['-B', 'scripts/ios/branding.py']);
console.log('Tunevio iOS source prepared. Archive and sign it on macOS before uploading to TestFlight.');
