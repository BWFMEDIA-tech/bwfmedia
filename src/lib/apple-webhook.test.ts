import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { handleAppleWebhook } from './apple-webhook.server';
import { APPLE_PRODUCTS } from './apple-products';
import { verifiedAppleSubscriptions } from './apple-subscription-validation';
const mocks = vi.hoisted(() => ({ read: vi.fn(), persist: vi.fn(), admin: {} }));
vi.mock('./apple-subscriptions.server', () => ({ readAppleSubscriber: mocks.read, persistAppleSubscriptions: mocks.persist }));
vi.mock('@/integrations/supabase/client.server', () => ({ supabaseAdmin: mocks.admin }));
const user = '11111111-1111-4111-8111-111111111111';
const request = (path: string, type: string, header = 'Bearer test-secret', body?: string) => new Request(`https://tunevio.com/api/public/hooks/${path}`, {
  method: 'POST', headers: { Authorization: header }, body: body ?? JSON.stringify({ event: { app_user_id: user, type, expiration_at_ms: 0 } }),
});
beforeEach(() => {
  vi.stubEnv('REVENUECAT_WEBHOOK_SECRET', 'test-secret'); vi.stubEnv('LOVABLE_API_KEY', 'test-gateway'); vi.stubEnv('UDC_REVENUECAT_API_KEY', 'test-connection');
  mocks.read.mockReset(); mocks.persist.mockReset(); mocks.persist.mockResolvedValue({ activePlans: [] });
});
afterEach(() => vi.unstubAllEnvs());
describe.each(['revenuecat', 'revenuecat-webhook'])('%s verified updates', path => {
  it('refreshes renewal from provider expiry, not notice claims', async () => {
    const verified = verifiedAppleSubscriptions({ subscriber: { original_app_user_id: user, subscriptions: { [APPLE_PRODUCTS.artist_pro]: {
      store: 'app_store', is_sandbox: false, purchase_date: '2026-12-01', expires_date: '2027-01-01',
    } } } }, user, Date.parse('2026-12-11'));
    mocks.read.mockResolvedValue(verified);
    expect((await handleAppleWebhook(request(path, 'RENEWAL'))).status).toBe(200);
    expect(mocks.persist).toHaveBeenCalledWith(mocks.admin, user, expect.arrayContaining([expect.objectContaining({ active: true, end: '2027-01-01T00:00:00.000Z' })]));
  });
  it('persists refunded provider membership as inactive', async () => {
    mocks.read.mockResolvedValue(verifiedAppleSubscriptions({ subscriber: { original_app_user_id: user, subscriptions: { [APPLE_PRODUCTS.artist_pro]: {
      store: 'app_store', is_sandbox: false, purchase_date: '2026-12-01', expires_date: '2027-01-01', refunded_at: '2026-12-11',
    } } } }, user, Date.parse('2026-12-11')));
    expect((await handleAppleWebhook(request(path, 'CANCELLATION'))).status).toBe(200);
    expect(mocks.persist).toHaveBeenCalledWith(mocks.admin, user, expect.arrayContaining([expect.objectContaining({ active: false })]));
  });
  it('denies unauthorized notice before reads or writes', async () => {
    expect((await handleAppleWebhook(request(path, 'RENEWAL', 'wrong'))).status).toBe(401);
    expect(mocks.read).not.toHaveBeenCalled(); expect(mocks.persist).not.toHaveBeenCalled();
  });
  it('requests retry if provider read fails', async () => {
    mocks.read.mockRejectedValue(new Error('provider unavailable'));
    expect((await handleAppleWebhook(request(path, 'RENEWAL'))).status).toBe(503);
    expect(mocks.persist).not.toHaveBeenCalled();
  });
  it('requests retry if persistence fails', async () => {
    mocks.read.mockResolvedValue([]); mocks.persist.mockRejectedValue(new Error('write failed'));
    expect((await handleAppleWebhook(request(path, 'EXPIRATION'))).status).toBe(503);
  });
  it('does not acknowledge missing account identity', async () => {
    expect((await handleAppleWebhook(request(path, 'RENEWAL', 'Bearer test-secret', '{"event":{}}'))).status).toBe(400);
    expect(mocks.persist).not.toHaveBeenCalled();
  });
  it('bounds streamed request size without Content-Length', async () => {
    expect((await handleAppleWebhook(request(path, 'RENEWAL', 'Bearer test-secret', 'x'.repeat(65537)))).status).toBe(413);
    expect(mocks.persist).not.toHaveBeenCalled();
  });
});
