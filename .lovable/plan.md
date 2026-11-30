# Restore studio payments and guest cart confirmations

## Customer rules
- Customers must be able to pay their own unpaid studio booking through the existing payment link, without gaining access to anyone else's booking.
- Guest merchandise buyers must see the verified payment result without needing an account. Membership and digital-music access still require the correct signed-in account.
- Paid, refunded, cancelled and completed records, previously sent emails, prices and unrelated permissions stay unchanged.

## Confirmed findings
1. Public studio submissions do not save an account owner. Both booking checkout and payment-return lookup require an owner, so ordinary customers cannot retrieve those bookings.
2. The shared checkout return asks signed-out shoppers to confirm a plan before checking whether they bought merchandise. The signed-out screen was reproduced in the browser.

## Changes
### Studio booking
- Keep the public studio request form and existing email payment links.
- Attach new signed-in requests to a server-verified account when its verified email matches the booking contact; never accept a client-supplied owner.
- Provide a narrowly scoped recovery path for unowned studio bookings using the signed-in account's server-verified email. Never take ownership from another account or use contact email to choose a Stripe customer.
- Apply the same authorization to checkout and confirmation lookup. Preserve administrative access and the existing Block/Mic Drop ownership paths.
- Show a clear sign-in prompt on studio payment links, retaining the booking destination after sign-in.
- Keep checkout writes limited to eligible unpaid bookings and check their outcome; never overwrite an existing payment session or settled record.

### Guest cart confirmation
- Add a public, read-only cart payment verifier using the existing Stripe integration. Return only purchase type and payment state, never names, addresses, email, customer identifiers or private account details.
- Identify newly created cart sessions explicitly. Recognize older cart sessions only when their Stripe payment mode, metadata and catalog line items establish that they belong to this flow.
- Show Payment complete only after Stripe confirms payment; show processing, unsuccessful or unavailable states accurately.
- Run cart verification before asking guests to sign in. Preserve the existing protected membership and digital-music confirmation handlers.
- Clear the cart only after its own payment is confirmed, not merely because a return link contains a session reference.

## Related places checked by reading code
| Place | Current result |
|---|---|
| Studio form, public submission and confirmation-email link | Owner missing; repair the submission/payment handoff without resending emails. |
| Booking package payment page and shared checkout function | Requires an owner but has no unowned-studio recovery; repair. |
| Booking payment-return page and session lookup | Same owner mismatch; repair with shared authorization and safe loading/error states. |
| Block booking submission | Saves the verified account owner; preserve. |
| Mic Drop booking and payment verification | Uses owned profile songs and verified booking/session identity; preserve. |
| Cart checkout and embedded cart | Supports guests but returns to the shared account-oriented screen; repair handoff and verification. |
| Shared checkout return | Incorrect guest sign-in branch; repair. |
| Pricing and membership confirmation | Intentionally signed-in and verifies ownership; preserve. |
| Digital-music storefront and confirmation | Intentionally signed-in and verifies buyer identity; preserve. |
| Artist Store product checkout, order receipt and order list | Separate guest receipt already exists; preserve. |
| Booking payment webhook and database status validation | Background payment processing does not repair missing booking ownership; preserve existing payment processing and status rules. |
| Admin studio bookings and shared booking management | Already has administrative access; preserve. |

## Technical boundaries
Reuse TanStack server functions, existing authentication, the current booking tables and Stripe customer-ownership resolver. No email-based Stripe customer matching, broad public booking reads, bulk ownership backfill, new payment products or historical payment changes. Any database change must be additive and explicitly justified; prefer the existing ownership column.

## Verification
- Add regressions for verified studio recovery, mismatched/unverified emails, already-owned rows, protected confirmation reads and settled-record preservation.
- Test guest cart paid/processing/failed results, invalid sessions, wrong payment mode, test/live separation and private-data exclusion.
- Run focused payment tests and the existing security suite.
- Verify studio checkout entry and guest confirmation on desktop and phone with test inputs; do not charge a real card or alter existing settled records.
- Resolve only the two supplied monitoring findings after their fixes are verified.