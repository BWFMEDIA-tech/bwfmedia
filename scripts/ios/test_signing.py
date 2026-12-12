import datetime
import unittest
from signing import validate_profile, export_options


class SigningTests(unittest.TestCase):
    def setUp(self):
        self.now = datetime.datetime(2026, 12, 9, tzinfo=datetime.timezone.utc)
        self.profile = {
            'ExpirationDate': datetime.datetime(2027, 12, 9),
            'TeamIdentifier': ['TESTTEAM'], 'ApplicationIdentifierPrefix': ['TESTTEAM'],
            'Entitlements': {'application-identifier': 'TESTTEAM.com.tunevio.app', 'get-task-allow': False,
                             'com.apple.developer.associated-domains': ['*']},
            'UUID': 'test-profile',
        }

    def test_exact_registered_bundle(self):
        self.assertEqual(validate_profile(self.profile, 'TESTTEAM', self.now), 'test-profile')
        self.profile['Entitlements']['application-identifier'] = 'TESTTEAM.app.lovable.tunevio'
        with self.assertRaises(ValueError):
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


if __name__ == '__main__':
    unittest.main()
