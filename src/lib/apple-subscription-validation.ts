import { z } from 'zod';
import { applePlanForProduct } from './apple-products';
const subscription = z.object({
  store: z.string(), is_sandbox: z.boolean(), expires_date: z.string().nullable(),
  purchase_date: z.string(), unsubscribe_detected_at: z.string().nullable().optional(),
  refunded_at: z.string().nullable().optional(), ownership_type: z.string().optional(),
});
export const RevenueCatSubscriber = z.object({ subscriber: z.object({
  original_app_user_id: z.string(), subscriptions: z.record(z.string(), subscription),
}) });
export function verifiedAppleSubscriptions(input: unknown, userId: string, now = Date.now()) {
  const { subscriber } = RevenueCatSubscriber.parse(input);
  if (subscriber.original_app_user_id !== userId) throw new Error('Apple purchase belongs to a different Tunevio account.');
  return Object.entries(subscriber.subscriptions).flatMap(([productId, sub]) => {
    const planId = applePlanForProduct(productId);
    if (!planId || sub.store !== 'app_store' || sub.ownership_type === 'FAMILY_SHARED') return [];
    const end = sub.expires_date ? Date.parse(sub.expires_date) : NaN;
    const start = Date.parse(sub.purchase_date);
    if (!Number.isFinite(end) || !Number.isFinite(start)) return [];
    return [{ planId, productId, sandbox: sub.is_sandbox, active: end > now && !sub.refunded_at,
      start: new Date(start).toISOString(), end: new Date(end).toISOString(),
      cancelAtEnd: Boolean(sub.unsubscribe_detected_at) }];
  });
}
