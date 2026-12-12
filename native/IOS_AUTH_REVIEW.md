# Guideline 4 authentication investigation

## Confirmed root cause
- Login and signup call the same `lovable.auth.signInWithOAuth` website helper. Outside an iframe its installed implementation assigns `window.location.href` to `/~oauth/initiate` and returns before establishing a session.
- A live, unauthenticated redirect trace confirmed `/~oauth/initiate` → `oauth.lovable.app/initiate` → `appleid.apple.com/auth/authorize`. The Apple authorization request uses `https://oauth.lovable.app/callback`, unchanged by this repair.
- The native shell previously had no AuthenticationServices authentication session or app callback handling. Allowing OAuth sites inside WKWebView is not an authentication session; Google rejects embedded webviews. Hiding Google avoids a button but does not solve the OAuth transport.
- Managed Auth supplies the broker flow, but the missing native session boundary is the integration defect. No evidence establishes a provider-side malfunction.

## Proposed and implemented approach
- Keep the managed broker and existing account identity exchange. Website OAuth still uses the generated helper unchanged. Email login/registration still run inside the app with the existing confirmation rules.
- In a new iOS binary, Apple and Google use `ASWebAuthenticationSession`, presented by the installed app. On iOS 17.4+ its HTTPS callback matches a unique cryptographically random path under `https://tunevio.com/auth/native/`. The pending plugin request receives the result directly, without opening Safari or navigating the main webview.
- Verify exact HTTPS origin/path and request binding before passing returned fragment tokens to the existing auth client's `setSession`. Then the existing account finishing helper verifies the user. Cancellation, unsupported iOS and missing plugins fail without an external-browser fallback.
- Serve a narrowly scoped Apple association file and request `webcredentials:tunevio.com` and `applinks:tunevio.com` entitlements. Do not authorize other URLs or change the provider callback.

## Native Apple sheet decision
Browserless `ASAuthorizationAppleIDProvider` is NOT enabled. Existing Apple identities are exchanged by the managed broker; tools did not establish that this app's bundle-ID tokens are accepted by that same exchange, or that Apple Services ID and App ID share the primary app/user identity mapping. Direct `signInWithIdToken` would risk failed authentication or duplicate accounts. This requires verified provider ownership, permitted audiences, Apple grouping, revocation support, and a compatible exchange before implementation. AuthenticationServices' web authentication session is the safe current approach, not a claim of a browserless Apple sheet.

## Release prerequisites and physical iPhone results
- Publish the website helper and association file before installing the new binary. Confirm `https://tunevio.com/.well-known/apple-app-site-association` returns JSON without a redirect or auth wall.
- Enable Associated Domains on the registered App ID. Regenerate the App Store distribution profile, then securely replace the existing GitHub provisioning-profile secret. Release signing now rejects profiles without this capability.
- This environment has neither Xcode nor a connected physical iPhone. Native compilation, TestFlight upload, Apple CDN association verification, and real-device OAuth return are UNVERIFIED. Do not report the rejection resolved on device or resubmit based only on unit tests.
- On a physical iPhone, test existing-account Apple and Google login, cancelled sheets, new-account social registration with terms accepted, email login, email registration and confirmation, logout/relogin, denied/expired sessions, and preservation of existing profile/purchases. Confirm each user returns to Tunevio without switching to the standalone Safari app.
- Email confirmation from Mail continues to use the existing HTTPS `/login` link. It is not covered by the new narrow `/auth/native/*` association; after confirmation, return to Tunevio and sign in. Automatic Mail-link handoff is not claimed.
- The managed broker's final token-fragment delivery through the native HTTPS callback must be confirmed on device. A missing-token response fails closed rather than creating or merging accounts.

## Automated results
- 41 authentication and release tests passed, including exact callback origin/path, request identity, denied/cancelled/missing tokens, existing website behavior, safe old-binary behavior and session-exchange failure.
- 8 Python signing tests passed, including rejection of profiles without Associated Domains.
- 240 existing security tests passed. No database, account, provider credential, permission, payment or streaming changes were made.
- Browser: website Apple/Google buttons remain available, rejected email credentials stay on `/login`, social signup without accepted terms stays on `/signup`, and a simulated old native shell shows update/email guidance without external navigation. Zero observed runtime errors. These checks are not successful real-account OAuth or physical-iPhone verification.

## Files changed
- `src/routes/login.tsx`, `src/routes/signup.tsx`: use the isolated native adapter only in the installed app; keep website login separate.
- `src/lib/account-native-social.ts`, `src/lib/native-auth-policy.ts` and their `.test.ts` files: request binding, credential validation, safe session restoration and regression tests.
- `src/routes/auth.native.$requestId.tsx`: safe fallback for a native-return URL opened outside the app.
- `src/routes/[.well-known]/apple-app-site-association.ts`: public Apple association JSON with an explicit JSON content type.
- `native/tunevio-auth/`: plugin package, TypeScript interface, Swift Package manifest and AuthenticationServices implementation.
- `capacitor.config.ts`, `ios/App/App/App.entitlements`, `ios/App/App.xcodeproj/project.pbxproj`, `ios/App/CapApp-SPM/Package.swift`: restrict main webview navigation, disable credential-bearing bridge logs and register associated domains/native plugin.
- `scripts/ios/signing.py`, `scripts/ios/test_signing.py`, `.github/workflows/ios-testflight.yml`: signing capability validation and authentication release checks.
- `package.json`, `bun.lock`, generated `src/routeTree.gen.ts`: dependency and route registration.
- `native/AGENTS.md`, `roadmap.md`, this review: architecture constraints, outstanding release/device tasks and evidence.