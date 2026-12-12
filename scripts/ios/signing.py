"""Validate an owner-supplied App Store profile and write private export settings."""
import datetime
import os
from pathlib import Path
import plistlib

BUNDLE_ID = 'com.tunevio.app'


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
