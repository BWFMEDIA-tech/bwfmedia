import { verifiedAppleSubscriptions } from './apple-subscription-validation';
import type { SupabaseClient } from '@supabase/supabase-js';
import type { Database } from '@/integrations/supabase/types';

export async function readAppleSubscriber(userId: string, gatewayKey: string, connectionKey: string) {
  const response = await fetch(`https://connector-gateway.lovable.dev/udc_revenuecat/v1/subscribers/${encodeURIComponent(userId)}`, {
    headers: { Authorization: `Bearer ${gatewayKey}`, 'X-Connection-Api-Key': connectionKey },
    cache: 'no-store', signal: AbortSignal.timeout(15000),
  });
  if (!response.ok) { console.error('[apple] verification service status', response.status); throw new Error('Apple purchase verification is unavailable. Try Restore purchases again.'); }
  return verifiedAppleSubscriptions(await response.json(), userId);
}

export async function persistAppleSubscriptions(admin: SupabaseClient<Database>, userId: string, verified: Awaited<ReturnType<typeof readAppleSubscriber>>) {
  // Sandbox purchases must never unlock live permissions: legacy access RPCs do not filter environment.
  const live = verified.filter((sub) => !sub.sandbox);
  const now = new Date().toISOString();
  // Expire missing/refunded/transferred rows too; never change Stripe subscriptions.
  if (!live.length) {
    const { error } = await admin.from('subscriptions').update({ status: 'expired', current_period_end: now, updated_at: now })
      .eq('user_id', userId).like('stripe_subscription_id', `apple:${userId}:%`);
    if (error) throw new Error('Could not refresh Apple membership.');
    return { activePlans: [], sandbox: verified.some((s) => s.sandbox && s.active) };
  }
  const rows = live.map((sub) => ({
    user_id: userId, stripe_subscription_id: `apple:${userId}:${sub.productId}`, stripe_customer_id: `apple:${userId}`,
    product_id: sub.productId, price_id: sub.planId, plan_type: sub.planId, role: sub.planId === 'artist_pro' || sub.planId === 'label_plan' ? 'artist' : 'listener',
    // Actual Apple price is localized and comes from StoreKit, not the US website list.
    price_cents: null, billing_interval: 'month', environment: 'live', status: sub.active ? 'active' : 'expired',
    current_period_start: sub.start, current_period_end: sub.end, start_date: sub.start, renewal_date: sub.end,
    cancel_at_period_end: sub.cancelAtEnd, updated_at: now,
  }));
  const { error } = await admin.from('subscriptions').upsert(rows, { onConflict: 'stripe_subscription_id' });
  if (error) throw new Error('Could not save verified Apple membership. Restore purchases to retry.');
  const { error: expireError } = await admin.from('subscriptions').update({ status: 'expired', current_period_end: now, updated_at: now })
    .eq('user_id', userId).like('stripe_subscription_id', `apple:${userId}:%`)
    .not('stripe_subscription_id', 'in', `(${rows.map((r) => r.stripe_subscription_id).join(',')})`);
  if (expireError) throw new Error('Could not refresh Apple membership.');
  return { activePlans: live.filter((s) => s.active).map((s) => s.planId), sandbox: false };
}
