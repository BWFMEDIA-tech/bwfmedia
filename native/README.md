# Tunevio iPhone phases 1 and 2

## Phase 1: native music session

`bun scripts/prepare-ios.ts` generates/syncs a Capacitor 8 Swift Package Manager project and adds the `audio` background mode to its Info.plist. The app ID is `com.tunevio.app`; the shell loads the production HTTPS site, not the editor URL.

The local audio-session plugin activates AVAudioSession playback only for the shared music player, supplies Now Playing title/artist/artwork/progress, and routes play/pause/next/previous/seek commands to the existing queue. It pauses when headphones disconnect and resumes after an interruption only when iOS permits it and music was playing. It does not create a second audio player, bypass previews, change stream accounting, or manage LiveKit tracks. The deployed website remains a web app; this is a native Capacitor shell, not a complete Swift rewrite.

**A new signed iOS binary is required.** Publishing web changes alone cannot install the native plugin or background entitlement. Generate on macOS, open `ios/App/App.xcodeproj`, choose the existing team/signing profile, enable In-App Purchase, archive, upload to App Store Connect, and install the new TestFlight build. Existing signing secrets are not present in this checkout; do not add them to source control.

## Phase 2: Apple subscriptions

The installed RevenueCat Capacitor SDK uses StoreKit for these existing App Store products:

| Tunevio plan | Apple product ID |
| --- | --- |
| Premium | com.tunevio.app.listenerpremium.monthly |
| Fan Premium | com.tunevio.app.fanpremium.monthly |
| Student | com.tunevio.app.student.monthly |
| Artist Pro | com.tunevio.app.artistpro.monthly |
| Label | com.tunevio.app.label.monthly |

The real **Tunevio iOS** App Store app with bundle ID `com.tunevio.app` was created in RevenueCat, and its public Apple SDK key is saved as `REVENUECAT_APPLE_PUBLIC_SDK_KEY`. All five existing Apple product IDs above are registered under that app and were read back successfully. Their Apple price, duration and trial configuration still needs validation against App Store Connect after credentials are uploaded; registration alone does not prove they are purchasable. Apple identifiers alone are not a private key or the SDK key. Set restore transfer behavior to **Keep with original App User ID** to avoid account reassignment. The public configuration endpoint exposes only the public SDK key; no private key leaves the server.

Upload credentials directly in RevenueCat: select Tunevio → Apps & providers (or Apps) → Tunevio iOS → In-app purchase key configuration. Select the matching `.p8` downloaded from App Store Connect → Users and Access → Integrations → In-App Purchase, enter the matching Key ID and Issuer ID, save and confirm **Valid credentials**. The general App Store Connect API key is a separate configuration. Never paste the private key in chat or add it to the repository.

Configure RevenueCat's webhook URL `https://tunevio.com/api/public/hooks/revenuecat` with Authorization `Bearer <the existing REVENUECAT_WEBHOOK_SECRET>`. That shared secret is already stored but cannot be displayed. If it is not known in RevenueCat, replace it securely in both places. Publish before activating the callback. The published endpoint returned HTTP 404 on the December 10 setup check, so renewal delivery is not yet ready; do not treat the preview-only callback as deployed.

Pricing inside iOS uses Apple-localized prices and Apple purchase sheets; purchase/restore are followed by an authenticated provider read. Signed-in identity comes from the existing bearer middleware, never request input. Only exact allow-listed App Store products owned by that account may update existing subscription rows. Namespace those rows with `apple:` in the legacy provider-ID fields to avoid touching Stripe records. This preserves the current schema and existing Tunevio-plan entitlement checks. Existing Artist Membership (`artist_monthly`) is a distinct entitlement, not silently granted by Artist Pro.

Renewals, cancellations and refunds trigger a fresh provider read, rather than trusting event fields. Failed provider checks grant nothing. Sandbox purchases are verified and reported, but **never persisted as production entitlements**, because current database entitlement helpers do not isolate sandbox records. No revenue, payout, free-trial eligibility, or card collection is fabricated. Apple's free trials require Apple's configured introductory offers and Apple payment eligibility, not Stripe's web trial rules. Website Stripe checkout stays unchanged.

## Required acceptance checks before release

- On a real iPhone, play a real full-length song, lock the phone for several minutes, switch apps and verify audio continuity; check title, artwork, seek and next/previous on Lock Screen and Control Center.
- Test call interruption, headphone removal, preview limit, rapid pause during signing, repeat/end advancement and live-stage audio separately. WKWebView background scheduling varies by iOS version; do not claim continuous locked-screen queue advancement until observed on devices.
- In Apple sandbox, purchase each available product, cancel, restore on the same Tunevio account and verify the sandbox confirmation. Confirm sandbox never grants production access.
- Test anonymous users, a different Tunevio account, unsupported products, expired/refunded subscriptions, failed verification and replayed renewal callbacks. Different accounts must not gain the original subscriber's access.
- Verify a real production purchase reads back in Billing and the existing entitlement checks, then cancellation/refund expiry. This requires actual Apple products, credentials, and a signed build; not exercised in the Linux browser environment.

No automatic publish, Apple upload, payout, or real charge is performed by these changes.
