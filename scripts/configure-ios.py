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
delegate = Path('ios/App/App/AppDelegate.swift')
if delegate.exists():
    text = delegate.read_text()
    if 'didRegisterForRemoteNotificationsWithDeviceToken' not in text:
        methods = '''
    func application(_ application: UIApplication, didRegisterForRemoteNotificationsWithDeviceToken deviceToken: Data) {
        NotificationCenter.default.post(name: .capacitorDidRegisterForRemoteNotifications, object: deviceToken)
    }

    func application(_ application: UIApplication, didFailToRegisterForRemoteNotificationsWithError error: Error) {
        NotificationCenter.default.post(name: .capacitorDidFailToRegisterForRemoteNotifications, object: error)
    }
'''
        pos = text.rfind('}')
        if pos < 0:
            raise SystemExit('Cannot configure native push: AppDelegate class not found.')
        text = text[:pos] + methods + text[pos:]
    if 'window?.backgroundColor = .black' not in text:
        signature = r'(func application\(_ application: UIApplication, didFinishLaunchingWithOptions[^\n]*\{)'
        text, changed = re.subn(signature, r'\1\n        window?.backgroundColor = .black', text, count=1)
        if changed != 1:
            raise SystemExit('Cannot configure the native launch window: launch handler not found.')
    delegate.write_text(text)
entitlements = Path('ios/App/App/App.entitlements')
if entitlements.exists():
    with entitlements.open('rb') as file:
        values = plistlib.load(file)
    values['aps-environment'] = 'production'
    with entitlements.open('wb') as file:
        plistlib.dump(values, file, sort_keys=False)
package = Path('ios/App/CapApp-SPM/Package.swift')
if package.exists():
    text = package.read_text()
    # The sandbox's dependency symlink must not become a machine-specific Xcode path.
    text = re.sub(r'path: "[^\"]*node_modules/', 'path: "../../../node_modules/', text)
    package.write_text(text)
