import { describe, expect, it } from 'vitest';
import { APPLE_PRODUCTS, applePlanForProduct } from './apple-products';
import { verifiedAppleSubscriptions } from './apple-subscription-validation';
const user = '11111111-1111-4111-8111-111111111111';
const now = Date.parse('2026-12-10T00:00:00Z');
const data = (overrides: Record<string, unknown> = {}, owner = user, product: string = APPLE_PRODUCTS.artist_pro) => ({ subscriber: {
  original_app_user_id: owner, subscriptions: { [product]: {
    store: 'app_store', is_sandbox: false, purchase_date: '2026-12-01T00:00:00Z', expires_date: '2027-01-01T00:00:00Z', ...overrides,
  } },
} });
describe('server-verified Apple subscription rules', () => {
  it('maps all five existing subscription product IDs without granting free Starter', () => {
    expect(Object.entries(APPLE_PRODUCTS).map(([plan, id]) => applePlanForProduct(id))).toEqual(Object.keys(APPLE_PRODUCTS));
    expect(applePlanForProduct('artist_starter')).toBeNull();
  });
  it('accepts the owned Artist Pro subscription with an exact future expiry', () => {
    expect(verifiedAppleSubscriptions(data(), user, now)).toEqual([{ planId: 'artist_pro', productId: APPLE_PRODUCTS.artist_pro,
      sandbox: false, active: true, start: '2026-12-01T00:00:00.000Z', end: '2027-01-01T00:00:00.000Z', cancelAtEnd: false }]);
  });
  it('denies another Tunevio account', () => { expect(() => verifiedAppleSubscriptions(data({}, 'another-user'), user, now)).toThrow('different Tunevio account'); });
  it('rejects an invented product', () => { expect(verifiedAppleSubscriptions(data({}, user, 'invented.pro'), user, now)).toEqual([]); });
  it('rejects non-Apple stores', () => { expect(verifiedAppleSubscriptions(data({ store: 'stripe' }), user, now)).toEqual([]); });
  it('marks expired subscriptions inactive', () => { expect(verifiedAppleSubscriptions(data({ expires_date: '2026-12-09T00:00:00Z' }), user, now)[0]?.active).toBe(false); });
  it('marks refunded subscriptions inactive despite future expiry', () => { expect(verifiedAppleSubscriptions(data({ refunded_at: '2026-12-09' }), user, now)[0]?.active).toBe(false); });
  it('rejects missing expiry rather than granting indefinite membership', () => { expect(verifiedAppleSubscriptions(data({ expires_date: null }), user, now)).toEqual([]); });
  it('keeps a canceled subscription active only until its paid expiry', () => { expect(verifiedAppleSubscriptions(data({ unsubscribe_detected_at: '2026-12-09' }), user, now)[0]).toMatchObject({ active: true, cancelAtEnd: true }); });
  it('identifies sandbox purchases separately', () => { expect(verifiedAppleSubscriptions(data({ is_sandbox: true }), user, now)[0]?.sandbox).toBe(true); });
  it('rejects family-shared purchases rather than assigning another subscriber entitlement', () => { expect(verifiedAppleSubscriptions(data({ ownership_type: 'FAMILY_SHARED' }), user, now)).toEqual([]); });
});
