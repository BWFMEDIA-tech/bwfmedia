"""Idempotently configure Capacitor's generated iPhone app for music playback."""
import plistlib
import re
from pathlib import Path
path = Path('ios/App/App/Info.plist')
if not path.exists():
    raise SystemExit('Generate the iOS project first with bun scripts/prepare-ios.ts')
with path.open('rb') as file:
    data = plistlib.load(file)
modes = data.get('UIBackgroundModes', [])
if 'audio' not in modes:
    modes.append('audio')
data['UIBackgroundModes'] = modes
data['ITSAppUsesNonExemptEncryption'] = False
data['NSMicrophoneUsageDescription'] = 'Tunevio uses your microphone when you join or host a live music stage.'
data['NSCameraUsageDescription'] = 'Tunevio uses your camera for live video broadcasts and freestyle battles.'
with path.open('wb') as file:
    plistlib.dump(data, file, sort_keys=False)
print('Configured background audio and live camera/microphone permission descriptions.')
package = Path('ios/App/CapApp-SPM/Package.swift')
if package.exists():
    text = package.read_text()
    # The sandbox's dependency symlink must not become a machine-specific Xcode path.
    text = re.sub(r'path: "[^\"]*node_modules/', 'path: "../../../node_modules/', text)
    package.write_text(text)
