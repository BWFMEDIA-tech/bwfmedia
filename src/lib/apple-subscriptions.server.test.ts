import { describe, expect, it, vi } from 'vitest';
import { persistAppleSubscriptions, readAppleSubscriber } from './apple-subscriptions.server';
import type { SupabaseClient } from '@supabase/supabase-js';
import type { Database } from '@/integrations/supabase/types';
function fakeAdmin() {
  const filters: unknown[][] = [];
  const chain = { eq: (...a: unknown[]) => { filters.push(a); return chain; }, like: (...a: unknown[]) => { filters.push(a); return chain; }, not: (...a: unknown[]) => { filters.push(a); return chain; }, then: (resolve: (v: unknown) => unknown) => Promise.resolve({ error: null }).then(resolve) };
  const upsert = vi.fn(async () => ({ error: null }));
  const update = vi.fn(() => chain);
  const admin = { from: vi.fn(() => ({ update, upsert })) } as unknown as SupabaseClient<Database>;
  return { admin, filters, upsert, update };
}
const user = '11111111-1111-4111-8111-111111111111';
const sub = { planId: 'artist_pro' as const, productId: 'com.tunevio.app.artistpro.monthly', sandbox: false, active: true, start: '2026-12-01T00:00:00Z', end: '2027-01-01T00:00:00Z', cancelAtEnd: false };
describe('Apple persistence security', () => {
  it('never persists a sandbox purchase as paid production access', async () => {
    const db = fakeAdmin();
    expect(await persistAppleSubscriptions(db.admin, user, [{ ...sub, sandbox: true }])).toEqual({ activePlans: [], sandbox: true });
    expect(db.upsert).not.toHaveBeenCalled();
    expect(db.filters).toContainEqual(['user_id', user]);
    expect(db.filters).toContainEqual(['stripe_subscription_id', `apple:${user}:%`]);
  });
  it('scopes production writes to the verified account and Apple namespace', async () => {
    const db = fakeAdmin();
    expect(await persistAppleSubscriptions(db.admin, user, [sub])).toEqual({ activePlans: ['artist_pro'], sandbox: false });
    expect(db.upsert).toHaveBeenCalledWith([expect.objectContaining({ user_id: user, stripe_subscription_id: `apple:${user}:${sub.productId}`, status: 'active', environment: 'live', plan_type: 'artist_pro', price_cents: null })], { onConflict: 'stripe_subscription_id' });
    expect(db.filters).toContainEqual(['stripe_subscription_id', `apple:${user}:%`]);
  });
  it('expires removed Apple membership without touching Stripe records', async () => {
    const db = fakeAdmin();
    await persistAppleSubscriptions(db.admin, user, []);
    expect(db.update).toHaveBeenCalledWith(expect.objectContaining({ status: 'expired' }));
    expect(db.filters).toContainEqual(['user_id', user]);
    expect(db.filters).toContainEqual(['stripe_subscription_id', `apple:${user}:%`]);
  });
  it('fails closed when the provider cannot verify a purchase', async () => {
    const fetchMock = vi.spyOn(globalThis, 'fetch').mockResolvedValue(new Response('Unavailable', { status: 503 }));
    await expect(readAppleSubscriber(user, 'test-gateway', 'test-connection')).rejects.toThrow('verification is unavailable');
    fetchMock.mockRestore();
  });
});
