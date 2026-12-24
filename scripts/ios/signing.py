"""Validate an owner-supplied App Store profile and write private export settings."""
import datetime
import os
import re
from pathlib import Path
import plistlib

BUNDLE_ID = 'com.tunevio.app'


def apply_target_signing(text, team_id, uuid):
    """Change only the App target's Release configuration, never project/package settings."""
    if not re.fullmatch(r'[A-Za-z0-9-]+', team_id) or not re.fullmatch(r'[A-Za-z0-9-]+', uuid):
        raise ValueError('Invalid signing identifier.')
    lists = re.findall(r'/\* Build configuration list for PBXNativeTarget "App" \*/ = \{(.*?)\n\t\t\};', text, re.S)
    if len(lists) != 1:
        raise ValueError('Expected one App target configuration list.')
    releases = re.findall(r'([A-F0-9]{24}) /\* Release \*/', lists[0])
    if len(releases) != 1:
        raise ValueError('Expected one App target Release configuration.')
    pattern = re.compile(r'\t\t' + releases[0] + r' /\* Release \*/ = \{.*?\n\t\t\};', re.S)
    matches = list(pattern.finditer(text))
    if len(matches) != 1:
        raise ValueError('App target Release configuration not found.')
    match = matches[0]
    block = match.group()
    if f'PRODUCT_BUNDLE_IDENTIFIER = {BUNDLE_ID};' not in block or 'name = Release;' not in block:
        raise ValueError('Release configuration does not belong to Tunevio.')
    settings = {
        'CODE_SIGN_STYLE': 'Manual',
        'DEVELOPMENT_TEAM': team_id,
        '"CODE_SIGN_IDENTITY[sdk=iphoneos*]"': '"Apple Distribution"',
        'PROVISIONING_PROFILE_SPECIFIER': uuid,
    }
    for key, value in settings.items():
        line = f'\t\t\t\t{key} = {value};'
        setting = re.compile(r'^\t\t\t\t' + re.escape(key) + r' = [^;]*;', re.M)
        if setting.search(block):
            block = setting.sub(lambda _: line, block)
        else:
            block = block.replace('buildSettings = {', 'buildSettings = {\n' + line, 1)
    return text[:match.start()] + block + text[match.end():]


def validate_profile(profile, team_id, now=None):
    now = now or datetime.datetime.now(datetime.timezone.utc)
    expires = profile.get('ExpirationDate')
    if not isinstance(expires, datetime.datetime):
        raise ValueError('Provisioning profile has no expiry date.')
    if expires.replace(tzinfo=datetime.timezone.utc) <= now:
        raise ValueError('Provisioning profile has expired.')
    if team_id not in profile.get('TeamIdentifier', []):
        raise ValueError('Provisioning profile does not match the configured Apple Team ID.')
    entitlements = profile.get('Entitlements', {})
    if entitlements.get('aps-environment') != 'production':
        raise ValueError('Enable Push Notifications on com.tunevio.app and replace the App Store distribution profile before uploading this build.')
    prefixes = profile.get('ApplicationIdentifierPrefix', [])
    if entitlements.get('application-identifier') not in [f'{prefix}.{BUNDLE_ID}' for prefix in prefixes]:
        raise ValueError('Provisioning profile does not match the registered Tunevio bundle ID.')
    if entitlements.get('get-task-allow') or profile.get('ProvisionedDevices') or profile.get('ProvisionsAllDevices'):
        raise ValueError('Use an App Store distribution profile, not development, Ad Hoc, or enterprise.')
    domains = entitlements.get('com.apple.developer.associated-domains', [])
    required_domains = ['webcredentials:tunevio.com', 'applinks:tunevio.com']
    if '*' not in domains and not all(domain in domains for domain in required_domains):
        raise ValueError('Enable Associated Domains on the Tunevio App ID and replace the GitHub App Store provisioning profile before releasing in-app OAuth.')
    uuid = profile.get('UUID')
    if not isinstance(uuid, str) or not uuid:
        raise ValueError('Provisioning profile is missing its UUID.')
    return uuid


def export_options(team_id, uuid):
    return {
        'method': 'app-store-connect', 'destination': 'export',
        'teamID': team_id, 'signingStyle': 'manual',
        'signingCertificate': 'Apple Distribution',
        'provisioningProfiles': {BUNDLE_ID: uuid},
        'manageAppVersionAndBuildNumber': False, 'uploadSymbols': True,
    }


if __name__ == '__main__':
    root = Path(os.environ['RUNNER_TEMP']) / 'tunevio-signing'
    team = os.environ['APPLE_TEAM_ID']
    with (root / 'profile.plist').open('rb') as file:
        uuid = validate_profile(plistlib.load(file), team)
    profiles = Path.home() / 'Library/MobileDevice/Provisioning Profiles'
    profiles.mkdir(parents=True, exist_ok=True)
    target = profiles / f'{uuid}.mobileprovision'
    target.write_bytes((root / 'app.mobileprovision').read_bytes())
    target.chmod(0o600)
    with (root / 'ExportOptions.plist').open('wb') as file:
        plistlib.dump(export_options(team, uuid), file)
    with open(os.environ['GITHUB_ENV'], 'a') as file:
        file.write(f'PROFILE_UUID={uuid}\nPROFILE_PATH={target}\n')
    project = Path('ios/App/App.xcodeproj/project.pbxproj')
    project.write_text(apply_target_signing(project.read_text(), team, uuid))
