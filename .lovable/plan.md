# Artist commerce on Tunevio: fan memberships and merchandise

Planning only. Nothing was changed. Everything under "What exists" was read from the code and the database in this session.

## 1. What exists and can be reused

**Payments**
- One connected Stripe account, used in test and live mode with a guard that refuses a key from the wrong mode. Shared helper for customers that never matches by email.
- One payment confirmation endpoint that verifies Stripe's signature and already handles: completed, expired and failed checkouts, subscription created/updated/deleted, paid invoices, refunds, new disputes and payout-account updates.
- Embedded checkout inside Tunevio pages, plus the Stripe customer portal for plan changes.

**Platform plans (must stay untouched)**
- Listener, Student, Fan, Artist Pro, Label and the Arena artist membership live in the `subscriptions` and `play_memberships` tables. Plan perks are decided from those rows. Fan memberships must never be written there, or a fan paying an artist could be read as a platform plan.

**Artist Store (merchandise) – mostly built**
- Products, variants (own price, cost, stock), photos, admin review before sale, shipping rules (domestic, international), orders, order history events, earnings ledger, artist order page, admin pages, buyer receipts.
- Checkout reads price and stock on the server, collects the shipping address, turns on automatic tax, and allows guests with a rate limit.
- Payment confirmation marks the order paid once, reduces stock, and records earnings from the real card fee. Refunds and disputes reverse the earnings once.
- Access rules: buyers see their own orders, sellers (or their label managers, or admins) see theirs, and clients cannot change price, status or payment fields.
- Current setting: the artist keeps 100% of net profit and ships their own orders.

**Payouts**
- Artists open a Stripe payout account (Express). Tunevio collects the payment, then sends the artist's share as a transfer through a scheduled job with a duplicate guard.

**Member-only content**
- A table for artist exclusive posts exists with "public" and "followers" visibility. It is empty and has no paid level.

## 2. Gaps found (these shape the plan)

1. **Fan memberships do not exist.** No tiers, no fan subscription records, no paid content gate.
2. **Store earnings cannot be paid out.** The balance used for payouts adds up tips and the older Shopify commissions only. Store earnings are recorded but never reach the artist's available balance.
3. **Real money has not been proven.** 0 store orders, 4 products (none fully on sale), 2 payout accounts (1 ready), 1 payout request and it failed.
4. **One product per checkout.** The existing cart belongs to the older merch catalog, not Artist Store products.
5. **Stock is not held during checkout.** It is reduced only after payment, so two fans can buy the last item.
6. **Disputes are only half handled.** A new dispute reverses earnings; a dispute won later does not restore them. Failed renewals on fan memberships have no handling because the feature does not exist.
7. **No SKU field**, no artist-requested cancellation flow, no single commerce dashboard.
8. **No iPhone-app guard on store or membership checkout screens** was found in the page code.

## 3. Proposed design

### Payment flow (same for both products)
Keep the flow already in place: Tunevio charges the fan on Tunevio's Stripe account, records the artist's share in a ledger, and pays it out by transfer. Reasons: it is what the payout accounts were created for, it needs no change to existing accounts, and one cart can hold items from several artists. Destination charges are not proposed because the existing payout accounts were set up with Stripe, not Tunevio, liable for losses, which that method does not fit.

Consequence to confirm: **Tunevio is the merchant of record.** Tunevio's name is on the card statement, Tunevio collects and remits sales tax, and Tunevio's balance absorbs refunds and disputes before recovering them from the artist's future earnings.

### Fan memberships (new, separate from platform plans)
New tables, all with per-owner access rules:
- `artist_membership_tiers`: artist, name, benefits text, price, interval (month or year), status (draft, active, paused, archived), Stripe product and price ids.
- `artist_fan_subscriptions`: fan, artist, tier, status, period end, cancel-at-period-end, test/live mode, Stripe ids. Written only by the payment confirmation endpoint.
- `artist_membership_ledger`: one row per paid invoice and one per reversal, with gross, real fee, platform share, artist share.
- Add a "members" level, and optionally a specific tier, to the existing exclusive content table. Access is checked in the database, not in the page.

Flow: artist creates a tier → Tunevio creates the Stripe product and price on the server → fan checks out in the embedded checkout with a new label `artist_fan_subscription` → the confirmation endpoint routes by that label only to the new tables → each paid invoice adds earnings → failed renewal marks the membership past due and removes access after Stripe's retry window → cancel keeps access to period end → refund or dispute reverses that invoice's earnings. Price edits create a new Stripe price; existing members keep theirs. Pausing a tier stops new sign-ups only.

### Merchandise (extend, do not rebuild)
- Add SKU to products and variants.
- Store cart: multiple Artist Store items in one checkout, one order row per item so each artist sees only their own.
- Stock hold: reserve at checkout start, release on expiry, failure or cancel, convert on payment.
- Cancellation before shipping (artist or admin) with refund through the existing refund path.
- Dispute won/lost handling so earnings are restored or stay reversed.
- Keep admin review before sale, artist-fulfilled shipping, and the existing shipping rules. No carrier labels or live tracking lookups are claimed; the artist enters carrier and tracking by hand, as today.

### Payout balance
Replace nothing; extend the balance calculation to add store and membership ledgers, net of reversals, with a hold period before funds become available (length is a business decision).

### Dashboards
- Artist: one Commerce section in the Artist Dashboard with revenue, active members, orders, stock, tiers, payout status and a transaction list. Reuses the current store manage and orders pages.
- Fan: "My memberships" and "My orders" under Settings, with cancel and receipt.
- Admin: memberships and store transactions, refunds, disputes and negative balances added to the existing admin transactions and payouts pages, with audit log entries.

## 4. Secrets and configuration

Already present: live and test Stripe keys, a restricted key, RevenueCat keys.
Could not be confirmed from here and must be checked before launch:
- The two webhook signing secrets the confirmation endpoint reads.
- That Stripe's webhook sends the extra events needed: failed invoice, dispute closed, refund updated.
- That Stripe Tax is active with Tunevio's tax registrations (checkout already asks for automatic tax).
- That Stripe Connect is fully approved on the live account (the only payout so far failed).
- The Stripe customer portal settings for cancelling fan memberships.

## 5. Apple / iPhone app constraints

- **Physical merchandise:** Apple allows card payment for physical goods. Stripe checkout can stay in the app.
- **Fan memberships and member-only content are digital.** Apple's rules generally require In-App Purchase for digital content used in the app, with Apple's commission. Options, each a business decision:
  1. Web only: hide membership purchase in the iPhone app; members who joined on the web still get access. Lowest risk, matches how digital music purchases are treated today.
  2. Apple In-App Purchase for memberships. Apple needs products defined in advance, so artist-set prices would have to map to fixed price levels, and Apple's fee changes the artist's share.
  3. U.S. external purchase link, which needs an Apple entitlement and has its own reporting rules.
- The iPhone app must not show buttons or wording that steer users to pay elsewhere unless option 3 is approved. This needs an explicit screen-by-screen check, since no such guard exists on these pages today.

## 6. Decisions only you can make (blocking)

1. Tunevio's fee on fan memberships (percentage or flat), and whether it differs by artist plan. No rate exists today.
2. Confirm merchandise stays at 100% of net profit to the artist.
3. Who pays card fees on memberships: artist, Tunevio or shared.
4. Confirm Tunevio as merchant of record, including sales tax responsibility. Needs your accountant or attorney.
5. Who absorbs dispute fees and unrecovered refunds when an artist's balance is negative.
6. Payout hold period and minimum for commerce earnings.
7. Which artists may sell memberships: all, or paid artist plans only. Minimum and maximum tier price. Monthly only, or yearly too.
8. Refund policy for memberships and merchandise, and the cancellation window for orders.
9. iPhone option 1, 2 or 3 above.
10. New legal drafts (membership terms, seller terms, refund policy), created as drafts for your review only.

## 7. Phased rollout and tests

**Phase 0 – Prove what exists (test mode, no new features).** One real test order end to end: pay, stock drops, earnings recorded, refund reverses. Verify webhook secrets, tax and Connect status.

**Phase 1 – Make store earnings payable.** Balance calculation, hold period, dispute outcome handling. Tests: balance math, each reversal counted once, one artist cannot see another's ledger.

**Phase 2 – Fan memberships on the web.** Tiers, checkout, renewals, failed payments, cancel, content gate, fan and artist screens. Tests: fan row never appears as a platform plan, repeated events do not double-count, tampered price or tier id is rejected, access ends at the right time, cross-artist reads are refused.

**Phase 3 – Store cart and stock holds.** Tests: two buyers for the last item, expired checkout releases stock, orders split per artist.

**Phase 4 – Dashboards and admin oversight.** Tests: admin-only actions refused for others and written to the audit log.

**Phase 5 – iPhone decision applied**, then a limited launch with a few artists in live mode before opening to all.

Existing data stays as is: all changes add tables or columns, current orders and plans are not migrated or rewritten, and each phase sits behind a switch so it can be turned off.

## Cannot be completed without you
- Any live launch: decisions 1 to 9.
- Real-money verification: a live test purchase and a live payout by you.
- Tax and merchant-of-record sign-off: professional advice.
- iPhone memberships: your Apple choice, and App Store review.
