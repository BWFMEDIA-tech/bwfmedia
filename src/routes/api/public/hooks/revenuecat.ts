import { createFileRoute } from '@tanstack/react-router';
export const Route = createFileRoute('/api/public/hooks/revenuecat')({ server: { handlers: {
  POST: async ({ request }) => {
    const { handleAppleWebhook } = await import('@/lib/apple-webhook.server');
    return handleAppleWebhook(request);
  },
} } });
