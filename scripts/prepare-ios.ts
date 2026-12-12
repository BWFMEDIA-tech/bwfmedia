import { cpSync, existsSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
const run = (command: string, args: string[]) => {
  const result = spawnSync(command, args, { stdio: 'inherit' });
  if (result.status !== 0) throw new Error(`${command} failed`);
};
// Local file dependencies can remain cached after editing Swift sources.
cpSync('native/tunevio-audio', 'node_modules/@tunevio/native-audio-session', { recursive: true });
cpSync('native/tunevio-auth', 'node_modules/@tunevio/native-auth', { recursive: true });
if (!existsSync('ios/App/App.xcodeproj')) run('bunx', ['cap', 'add', 'ios', '--packagemanager', 'SPM']);
run('bunx', ['cap', 'sync', 'ios']);
run('python3', ['scripts/configure-ios.py']);
console.log('Tunevio iOS source prepared. Archive and sign it on macOS before uploading to TestFlight.');
