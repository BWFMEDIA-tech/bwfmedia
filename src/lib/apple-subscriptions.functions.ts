import { createServerFn } from '@tanstack/react-start';
import { requireSupabaseAuth } from '@/integrations/supabase/auth-middleware';

export const getApplePurchaseConfiguration = createServerFn({ method: 'GET' }).handler(async () => {
  const key = process.env['REVENUECAT_APPLE_PUBLIC_SDK_KEY'];
  return { publicKey: key?.startsWith('appl_') ? key : null };
});

export const syncMyAppleSubscription = createServerFn({ method: 'POST' })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const gatewayKey = process.env['LOVABLE_API_KEY'];
    const connectionKey = process.env['UDC_REVENUECAT_API_KEY'];
    if (!gatewayKey || !connectionKey) throw new Error('Apple purchase verification is not configured.');
    const { readAppleSubscriber, persistAppleSubscriptions } = await import('./apple-subscriptions.server');
    const verified = await readAppleSubscriber(context.userId, gatewayKey, connectionKey);
    // Caller identity and provider ownership have both been checked before privileged writes.
    const { supabaseAdmin } = await import('@/integrations/supabase/client.server');
    return persistAppleSubscriptions(supabaseAdmin, context.userId, verified);
  });
