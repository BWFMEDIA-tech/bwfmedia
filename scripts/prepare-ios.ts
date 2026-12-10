import { existsSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
const run = (command: string, args: string[]) => {
  const result = spawnSync(command, args, { stdio: 'inherit' });
  if (result.status !== 0) throw new Error(`${command} failed`);
};
if (!existsSync('ios/App/App.xcodeproj')) run('bunx', ['cap', 'add', 'ios', '--packagemanager', 'SPM']);
run('bunx', ['cap', 'sync', 'ios']);
run('python3', ['scripts/configure-ios.py']);
console.log('Tunevio iOS source prepared. Archive and sign it on macOS before uploading to TestFlight.');
