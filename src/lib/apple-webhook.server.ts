import { z } from "zod";

const EventSchema = z.object({ event: z.object({ app_user_id: z.uuid() }) });

/** Both deployed addresses verify and refresh provider state, never event grants. */
export async function handleAppleWebhook(request: Request) {
  const secret = process.env['REVENUECAT_WEBHOOK_SECRET'];
  const gatewayKey = process.env['LOVABLE_API_KEY'];
  const connectionKey = process.env['UDC_REVENUECAT_API_KEY'];
  const respond = (text: string, status = 200) => new Response(text, { status, headers: { 'Cache-Control': 'no-store' } });
  if (!secret || !gatewayKey || !connectionKey) return respond('Not configured', 503);
  const digest = async (value: string) => new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(value)));
  const [a, b] = await Promise.all([digest(request.headers.get('Authorization') ?? ''), digest(`Bearer ${secret}`)]);
  let difference = 0;
  for (let i = 0; i < a.length; i++) difference |= (a[i] ?? 0) ^ (b[i] ?? 0);
  if (difference !== 0) return respond('Unauthorized', 401);
  if (Number(request.headers.get('content-length') ?? '0') > 65536) return respond('Too large', 413);
  try {
    // Bound the body while reading, including requests without Content-Length.
    const reader = request.body?.getReader();
    if (!reader) return respond('Invalid event', 400);
    const chunks: Uint8Array[] = [];
    let size = 0;
    while (true) {
      const { value, done } = await reader.read();
      if (done) break;
      size += value.byteLength;
      if (size > 65536) { await reader.cancel(); return respond('Too large', 413); }
      chunks.push(value);
    }
    const bytes = new Uint8Array(size);
    let offset = 0;
    for (const chunk of chunks) { bytes.set(chunk, offset); offset += chunk.length; }
    const { event } = EventSchema.parse(JSON.parse(new TextDecoder().decode(bytes)));
    const { readAppleSubscriber, persistAppleSubscriptions } = await import('./apple-subscriptions.server');
    const verified = await readAppleSubscriber(event.app_user_id, gatewayKey, connectionKey);
    const { supabaseAdmin } = await import('@/integrations/supabase/client.server');
    await persistAppleSubscriptions(supabaseAdmin, event.app_user_id, verified);
    return respond('OK');
  } catch (error) {
    if (error instanceof z.ZodError || error instanceof SyntaxError) return respond('Invalid event', 400);
    console.error('[apple] subscription refresh failed');
    return respond('Retry later', 503);
  }
}