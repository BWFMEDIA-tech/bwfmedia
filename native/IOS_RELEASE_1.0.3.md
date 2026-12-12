# iOS 1.0.3 (3.3): pre-compilation report

## What was wrong
The installed app reports native sign-in unavailable when Capacitor cannot discover TunevioAuth. The reported installed version is 1.0.0 (3.2); that binary cannot be inspected here, so its actual plugin contents are unverified. The source already contains an AuthenticationServices plugin. Release automation still defaulted to 1.0.2 and derived Apple build numbers from GitHub run numbers; local Xcode configurations still had version 1.0 and build 1.

## Changes for this request
- `ios/App/App.xcodeproj/project.pbxproj`: Debug and Release now use MARKETING_VERSION 1.0.3 and CURRENT_PROJECT_VERSION 3.3.
- `.github/workflows/ios-testflight.yml`: defaults to 1.0.3 (3.3), validates the explicit build number and uses the shared native preparation script. Increase the build input after any successful upload; Apple rejects duplicate uploaded builds.
- `scripts/prepare-ios.ts`: refreshes TunevioAuth as well as the music plugin before Capacitor sync, preventing stale local Swift copies.
- `src/lib/ios-release.test.ts`: regression coverage for both version values and native plugin inclusion.
- `roadmap.md`, this report: release safeguards and remaining verification.

## Authentication status
- **TunevioAuth registration:** Capacitor sync discovers `@tunevio/native-auth@1.0.0`. Generated `packageClassList` includes `TunevioAuthPlugin`; Swift Package Manager links `TunevioNativeAuth`. Compiled registration on a physical iPhone remains unverified.
- **Apple and Google:** existing plugin uses AuthenticationServices `ASWebAuthenticationSession`, with an exact request-bound HTTPS callback and no external-browser fallback. iOS 17.4 or later is required. Successful real-device login and registration remain unverified.
- **Browserless native Apple sheet:** `ASAuthorizationAppleIDProvider` is not implemented. Provider audience and account-identity compatibility are not verified, so enabling a direct token exchange would risk existing accounts. This release does not claim Face ID/browserless Apple sign-in.
- **Existing accounts, sessions and email:** no account, auth configuration, database, login/password or provider callback changes. The website retains its existing managed OAuth flow. Email sign-in is preserved, not newly device-tested.
- **Warning:** retained for binaries without the plugin. It must not be hidden to imply social authentication works.

## Published callback and signing
`https://tunevio.com/.well-known/apple-app-site-association` returned HTTP 200 with application/json and the expected app identifier and `/auth/native/*` association during this preparation. Apple CDN adoption and device association remain unverified. The existing Apple provider redirect URI remains `https://oauth.lovable.app/callback`.

The app requests Associated Domains and the signing validator rejects profiles lacking that capability. Confirm it is enabled for the existing App ID and replace the existing GitHub provisioning-profile secret with a refreshed App Store profile if necessary.

## GitHub and compilation status
The existing repository and workflow are retained. No repository was created, no branch was overwritten, and no push or workflow dispatch was performed here. Local commit creation is not proof that the connected GitHub repository has synchronized; verify the final commit in the connected repository before running the workflow.

Xcode and a physical iPhone are unavailable in this environment. Source preparation is possible here; successful native compilation, signing, upload and TestFlight availability are not established. A new TestFlight binary has **not** been confirmed.

## Required device checks after compilation/upload
1. Install 1.0.3 (3.3) through TestFlight and confirm the displayed version.
2. Sign in with existing Apple and Google accounts, then cancel and retry each flow. Confirm direct return to Tunevio, never the standalone Safari app.
3. Test social registration with accepted terms and verify existing profile/purchase identity is unchanged.
4. Test email/password sign-in, registration, email confirmation and logout/relogin.
5. Confirm the missing-plugin warning is absent only where the plugin is available; retain safe email guidance on unsupported versions.

## Validation
- Shared native preparation completed successfully and rediscovered TunevioAuth.
- 44 release and authentication tests passed, including both version values and native plugin inclusion.
- 8 Python signing tests passed.
- 240 existing security tests passed.
- These are automated source/preparation results, not native compilation or real-device authentication results.