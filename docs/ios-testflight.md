# Tunevio automated TestFlight uploads

The **iOS TestFlight** workflow uses the existing iPhone project with bundle ID `com.tunevio.app`. It runs security checks before signing, exports a signed IPA, uploads it to App Store Connect, and removes its temporary signing credentials. It does not publish the website, change payments, submit an App Store review, or invite testers automatically.

## One-time GitHub setup

1. Connect this project through **Lovable Project settings → Git → GitHub** if it is not already connected. This workflow reaches that repository through the normal code sync.
2. In that GitHub repository, open **Settings → Environments**, create **testflight**, and restrict deployment to your release branch and `ios-v*` tags. Add a required reviewer if your GitHub plan supports it. Never run releases from untrusted branches.
3. Add these **environment variables**:

| Name | Value |
| --- | --- |
| `APPLE_TEAM_ID` | Already supplied as the workflow default `6V4844R2VV`. Set this variable only to override it. This is not the App Store Connect Issuer ID. |
| `ASC_KEY_ID` | Already supplied as a workflow default. Set this variable only to override it. |
| `ASC_ISSUER_ID` | Already supplied as a workflow default. Set this variable only to override it. |

4. Add these **environment secrets**, not committed files or Lovable runtime secrets:

| Name | Contents |
| --- | --- |
| `ASC_PRIVATE_KEY_P8` | Complete contents of the downloaded App Store Connect `.p8` file, including BEGIN/END lines. Use a team API key with upload permission, such as App Manager. |
| `IOS_DISTRIBUTION_P12_BASE64` | Base64 of an Apple Distribution certificate exported **with its private key** as `.p12`. |
| `IOS_DISTRIBUTION_P12_PASSWORD` | The password chosen when exporting that `.p12`. |
| `IOS_PROVISION_PROFILE_BASE64` | Base64 of an **App Store Connect distribution** `.mobileprovision` for `com.tunevio.app`, using the same distribution certificate and Team ID. |

An App Store Connect API key alone does **not** sign an iPhone app. Create the distribution certificate and profile in Apple Developer Certificates, Identifiers & Profiles. Certificate/private-key export generally needs macOS Keychain Access or your existing signing provider. Do not paste private keys into chat. Do not revoke working certificates as part of this setup.

On a Mac, copy base64 files directly into the clipboard without printing them:

```sh
base64 -i /path/to/distribution.p12 | pbcopy
base64 -i /path/to/Tunevio.mobileprovision | pbcopy
```

## Run a release

- First run: **GitHub → Actions → iOS TestFlight → Run workflow**, select your trusted release branch and enter the app version, such as `1.0.0`.
- Automatic run: push a tag like `ios-v1.0.0` from your trusted release branch. Each tag triggers the same required checks and upload. Ordinary pushes and pull requests do not receive Apple credentials or upload builds.
- The workflow selects the latest stable Xcode installed on GitHub's macOS runner, uses Node 24 and Bun 1.3.3, and installs the frozen project dependencies.
- Each run uses `GitHub run number.run attempt` as its build number, respecting Apple’s four-digit/two-digit limits and increasing on reruns. If you previously uploaded a higher build number, update this strategy before running.
- Download the signed IPA from that run's artifacts if needed. Credentials, profiles and archives are not uploaded as artifacts; the IPA is retained for seven days.
- After Apple finishes processing, open **App Store Connect → Tunevio → TestFlight**. Complete export compliance and any testing-review requirements. A successful upload is not an App Store approval.

## What stays unchanged

The native app loads `https://tunevio.com` over HTTPS, matching the existing Capacitor architecture. `native-web` is only the minimal local bootstrap, not the TanStack server output. The production site must already be published and working. Web authentication, music, billing, artist data, streaming and administrative systems are untouched. The consumption-first native purchase policy remains in place.

## Verification and remaining requirements

Local configuration and profile-validation tests can run on Linux. A signed archive and real TestFlight upload require the GitHub macOS runner and the four secrets above. Signing capability entitlements must match the existing native project; configure Apple sign-in and push capabilities separately only if required by that project. This workflow does not add either capability.

Before public release, verify the installed app on a real iPhone, including sign-in, microphone/camera permissions, playback, external links, account deletion and the existing native purchase restrictions. Renew expired certificates/profiles and keep the workflow's chosen SDK compatible with Apple's submission requirements. Review third-party action updates before adopting them.

## Current release
The workflow defaults to 1.0.1 and runs when its restored configuration or native project reaches main, as well as manually or from an ios-v tag. It uses the current commit and configures background audio after Capacitor sync. Apple processing and environment approvals can delay availability. Publish the website separately so the HTTPS app receives the latest video and payment corrections.
