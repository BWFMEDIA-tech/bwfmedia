import { describe, expect, it, vi } from 'vitest';
const handle = vi.hoisted(() => vi.fn(async () => new Response('OK')));
vi.mock('@/lib/apple-webhook.server', () => ({ handleAppleWebhook: handle }));
import { Route as current } from '@/routes/api/public/hooks/revenuecat';
import { Route as legacy } from '@/routes/api/public/hooks/revenuecat-webhook';

describe('Apple notice addresses', () => {
  it.each([['current', current], ['legacy', legacy]])('%s address uses the shared verified refresh', async (_name, route) => {
    handle.mockClear();
    const request = new Request('https://tunevio.com/x', { method: 'POST', body: '{}' });
    const post = (route.options as any).server.handlers.POST;
    const response = await post({ request });
    expect(handle).toHaveBeenCalledWith(request);
    expect(response.status).toBe(200);
  });
});
