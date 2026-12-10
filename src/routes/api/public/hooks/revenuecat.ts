import { createFileRoute } from '@tanstack/react-router';
import { z } from 'zod';
const EventSchema = z.object({ event: z.object({ app_user_id: z.uuid() }) });
export const Route = createFileRoute('/api/public/hooks/revenuecat')({ server: { handlers: {
  POST: async ({ request }) => {
    const secret = process.env['REVENUECAT_WEBHOOK_SECRET'];
    const gatewayKey = process.env['LOVABLE_API_KEY'];
    const connectionKey = process.env['UDC_REVENUECAT_API_KEY'];
    if (!secret || !gatewayKey || !connectionKey) return new Response('Not configured', { status: 503 });
    const provided = request.headers.get('Authorization') ?? '';
    // Hash before comparing to avoid a shared-secret prefix timing leak.
    const digest = async (value: string) => new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(value)));
    const [a, b] = await Promise.all([digest(provided), digest(`Bearer ${secret}`)]);
    let difference = 0; for (let i = 0; i < a.length; i++) difference |= (a[i] ?? 0) ^ (b[i] ?? 0);
    if (difference !== 0) return new Response('Unauthorized', { status: 401 });
    if (Number(request.headers.get('content-length') ?? '0') > 65536) return new Response('Too large', { status: 413 });
    try {
      const text = await request.text();
      if (text.length > 65536) return new Response('Too large', { status: 413 });
      const { event } = EventSchema.parse(JSON.parse(text));
      const { readAppleSubscriber, persistAppleSubscriptions } = await import('@/lib/apple-subscriptions.server');
      // Never grant access from webhook fields. Re-read verified provider state on every retry/event.
      const verified = await readAppleSubscriber(event.app_user_id, gatewayKey, connectionKey);
      const { supabaseAdmin } = await import('@/integrations/supabase/client.server');
      await persistAppleSubscriptions(supabaseAdmin, event.app_user_id, verified);
      return new Response('OK', { headers: { 'Cache-Control': 'no-store' } });
    } catch (error) {
      if (error instanceof z.ZodError || error instanceof SyntaxError) return new Response('Invalid event', { status: 400 });
      console.error('[apple] subscription refresh failed');
      return new Response('Retry later', { status: 503 });
    }
  },
} } });
