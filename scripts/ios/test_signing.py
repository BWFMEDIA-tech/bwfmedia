import datetime
import unittest
from signing import validate_profile, export_options, apply_target_signing
from pathlib import Path
import re


class SigningTests(unittest.TestCase):
    def setUp(self):
        self.now = datetime.datetime(2026, 12, 9, tzinfo=datetime.timezone.utc)
        self.profile = {
            'ExpirationDate': datetime.datetime(2027, 12, 9),
            'TeamIdentifier': ['TESTTEAM'], 'ApplicationIdentifierPrefix': ['TESTTEAM'],
            'Entitlements': {'application-identifier': 'TESTTEAM.com.tunevio.app', 'get-task-allow': False,
                             'aps-environment': 'production',
                             'com.apple.developer.associated-domains': ['*']},
            'UUID': 'test-profile',
        }

    def test_exact_registered_bundle(self):
        self.assertEqual(validate_profile(self.profile, 'TESTTEAM', self.now), 'test-profile')
        self.profile['Entitlements']['application-identifier'] = 'TESTTEAM.app.lovable.tunevio'
        with self.assertRaises(ValueError):
            validate_profile(self.profile, 'TESTTEAM', self.now)

    def test_production_push_required(self):
        for value in [None, 'development']:
            self.profile['Entitlements']['aps-environment'] = value
            with self.assertRaisesRegex(ValueError, 'Push Notifications'):
                validate_profile(self.profile, 'TESTTEAM', self.now)

    def test_other_team_rejected(self):
        with self.assertRaises(ValueError):
            validate_profile(self.profile, 'OTHERTEAM', self.now)

    def test_expired_profile_rejected(self):
        self.profile['ExpirationDate'] = datetime.datetime(2026, 12, 8)
        with self.assertRaises(ValueError):
            validate_profile(self.profile, 'TESTTEAM', self.now)

    def test_non_store_profiles_rejected(self):
        for key, value in [('ProvisionedDevices', ['device']), ('ProvisionsAllDevices', True)]:
            with self.subTest(key=key):
                with self.assertRaises(ValueError):
                    validate_profile({**self.profile, key: value}, 'TESTTEAM', self.now)
        self.profile['Entitlements']['get-task-allow'] = True
        with self.assertRaises(ValueError):
            validate_profile(self.profile, 'TESTTEAM', self.now)

    def test_export_uses_same_bundle_without_changing_version(self):
        options = export_options('TESTTEAM', 'test-profile')
        self.assertEqual(options['provisioningProfiles'], {'com.tunevio.app': 'test-profile'})
        self.assertEqual(options['method'], 'app-store-connect')
        self.assertFalse(options['manageAppVersionAndBuildNumber'])

    def test_associated_domains_required_for_in_app_oauth(self):
        del self.profile['Entitlements']['com.apple.developer.associated-domains']
        with self.assertRaisesRegex(ValueError, 'Associated Domains'):
            validate_profile(self.profile, 'TESTTEAM', self.now)

    def test_exact_oauth_domains_allowed(self):
        self.profile['Entitlements']['com.apple.developer.associated-domains'] = ['webcredentials:tunevio.com', 'applinks:tunevio.com']
        self.assertEqual(validate_profile(self.profile, 'TESTTEAM', self.now), 'test-profile')

    def test_unrelated_domains_not_sufficient(self):
        self.profile['Entitlements']['com.apple.developer.associated-domains'] = ['webcredentials:example.com']
        with self.assertRaises(ValueError):
            validate_profile(self.profile, 'TESTTEAM', self.now)

    def test_manual_signing_only_changes_app_release(self):
        text = Path('ios/App/App.xcodeproj/project.pbxproj').read_text()
        signed = apply_target_signing(text, '6V4844R2VV', 'test-profile')
        release = re.compile(r'\t\t504EC3181FED79650016851F /\* Release \*/ = \{.*?\n\t\t\};', re.S)
        self.assertEqual(release.sub('', signed), release.sub('', text))
        block = release.search(signed).group()
        self.assertIn('CODE_SIGN_STYLE = Manual;', block)
        self.assertIn('DEVELOPMENT_TEAM = 6V4844R2VV;', block)
        self.assertIn('"CODE_SIGN_IDENTITY[sdk=iphoneos*]" = "Apple Distribution";', block)
        self.assertIn('PROVISIONING_PROFILE_SPECIFIER = test-profile;', block)
        self.assertNotIn('CODE_SIGNING_ALLOWED = NO', signed)
        self.assertEqual(apply_target_signing(signed, '6V4844R2VV', 'test-profile'), signed)

    def test_signing_rejects_unknown_app_target(self):
        text = Path('ios/App/App.xcodeproj/project.pbxproj').read_text()
        with self.assertRaises(ValueError):
            apply_target_signing(text.replace('PBXNativeTarget "App"', 'PBXNativeTarget "Other"'), 'TESTTEAM', 'test-profile')


if __name__ == '__main__':
    unittest.main()
