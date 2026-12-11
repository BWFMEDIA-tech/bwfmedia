# Reconcile open finding and audit Apple notice and guest cart fixes

## What the evidence shows

**Open monitoring finding: cannot be read in this session.** The monitoring findings tool isn't available here, so I can't name a finding ID or read its evidence. The referenced plan `.lovable/plan/restore-studio-payments-and-guest-cart-confirmations-2026-11-30.md` does not exist in the plan archive. `SECURITY_REVIEW.md` says no active backend findings remain, and `roadmap.md` has no open booking item.

**The only booking issue recorded in the project is a known risk note, not a confirmed alert.** It says studio and block booking checkout, retry and payment confirmation each read the booking fields separately. That is the studio booking ownership/payment recovery area. `booking-checkout.functions.test.ts` already covers 8 cases: recovery, email mismatch, unverified email, owner never overwritten, legacy read, other-user denial, failed persistence, resume. The shared encoder for those fields is a large fix that only you can approve, and commit e0ee96a7 did not touch it.

Reproduction for that risk, if it is the alert:
1. As a guest, start a Studio booking checkout.
2. Sign in with a different verified email and retry from the original link. The retry is refused.
3. Complete a live payment on a session whose booking fields are missing or changed. The payment webhook logs "missing bookingTable/bookingId metadata" and the booking is never confirmed.

## Apple notices (older address = older webhook path)

- Both `/api/public/hooks/revenuecat` and `/api/public/hooks/revenuecat-webhook` delegate to the same `handleAppleWebhook`. It checks the bearer secret, limits the body to 64 KB, re-reads the subscriber from RevenueCat and saves that result. It never trusts what the notice claims. Matches the request.
- Gap: no test proves that both paths use the same handler.

## Guest cart

- `checkout.return.tsx` confirms the cart before the sign-in check. It clears the cart only when the server returns `paid`. Processing and failed keep the items. Matches the request.
- Checkout and confirmation share the same limits from `cart-policy.ts`: 20 lines, 10 per item, 20 items total.

## Tests already passed (automated only)

- `apple-webhook.test.ts` (7): renewal comes from the provider, refund saves the membership as inactive, unauthorized notice is denied, retry when the provider fails, retry when saving fails, missing account ID, streamed size limit.
- `cart-payment.test.ts` (12) and `cart-policy.test.ts`, `video-*` tests.
- Last runs: security suite 189, then 240 on recheck; full suite 159 files and 1,065 tests. Also Playwright checks of guest return states with stubbed responses, and unsigned 401 on both webhook paths in preview.

## Not verified with Apple or a real device

- No real Apple sandbox renewal or refund has reached either path.
- The published site still needs publishing (the renewal path returned 404 earlier).
- No TestFlight build has been made from e0ee96a7.
- No restore purchase has been tried on a physical iPhone.

## Smallest safe next changes (tests only, no behavior change)

1. Add one route test: both webhook routes return the same status for the same request, and both call the shared refresh.
2. Add a guest return-page test: the cart is checked while signed out, sign-in is never shown for a cart, and clearing happens only for `paid`.
3. Booking finding: get the finding ID to confirm it first. If it matches, offer the shared booking metadata encoder as a separate plan, without changing payment verification or the sandbox fence.
4. Then you publish, run a TestFlight build, and send one sandbox renewal and one refund through each path.

Auth, payments, customer records, database and other features stay unchanged.
