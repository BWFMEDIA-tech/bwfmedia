import { createFileRoute, Link } from '@tanstack/react-router';
import { useEffect, useState } from 'react';
import { useServerFn } from '@tanstack/react-start';
import { CheckCircle2, Loader2 } from 'lucide-react';
import { getBookingByStripeSession } from '@/lib/booking-checkout.functions';
import { Button } from '@/components/ui/button';
import { useAuth } from '@/lib/auth-context';

export const Route = createFileRoute('/pay/return')({
  validateSearch: (s: Record<string, unknown>) => ({
    session_id: typeof s.session_id === 'string' ? s.session_id : undefined,
  }),
  head: () => ({ meta: [
    { title: 'Booking Confirmation — Tunevio' },
    { name: 'description', content: 'Check the verified payment status of your Tunevio booking.' },
    { property: 'og:title', content: 'Booking Confirmation — Tunevio' },
    { property: 'og:description', content: 'View your Tunevio booking payment confirmation.' },
    { property: 'og:type', content: 'website' },
    { name: 'twitter:card', content: 'summary' },
    { name: 'robots', content: 'noindex' },
  ] }),
  component: ReturnPage,
});

function ReturnPage() {
  const { user, loading: authLoading } = useAuth();
  const read = useServerFn(getBookingByStripeSession);
  const { session_id } = Route.useSearch();
  const [status, setStatus] = useState<'loading' | 'paid' | 'pending' | 'unknown' | 'error'>('loading');
  const [name, setName] = useState<string>('');

  useEffect(() => {
    if (!session_id) { setStatus('unknown'); return; }
    if (!user || authLoading) return;
    setStatus('loading');
    let attempts = 0;
    let cancelled = false;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const tick = async () => {
      attempts++;
      let result;
      try { result = await read({ data: { sessionId: session_id } }); }
      catch { if (!cancelled) setStatus('error'); return; }
      if (cancelled) return;
      if (!result) { setStatus('error'); return; }
      const bookingStatus = (result?.booking as any)?.status;
      const fullName = (result?.booking as any)?.full_name;
      if (fullName) setName(fullName);
      if (bookingStatus === 'confirmed' || bookingStatus === 'delivered') {
        setStatus('paid');
      } else if (attempts < 8) {
        timer = setTimeout(tick, 1500);
      } else {
        setStatus('pending');
      }
    };
    tick();
    return () => { cancelled = true; clearTimeout(timer); };
  }, [session_id, user, authLoading, read]);

  if (!authLoading && !user && session_id) return (
    <main className="mx-auto max-w-md px-6 py-16 text-center">
      <h1 className="text-2xl font-semibold">Sign in to view your booking confirmation</h1>
      <p className="my-6 text-muted-foreground">Use the account with the verified email that received your booking link.</p>
      <Button asChild><Link to="/login" search={{ next: `/pay/return?session_id=${encodeURIComponent(session_id)}` }}>Sign in</Link></Button>
    </main>
  );

  return (
    <div className="min-h-screen flex items-center justify-center bg-background text-foreground px-6">
      <div className="max-w-md w-full text-center">
        {status === 'loading' && (<>
          <Loader2 className="w-12 h-12 mx-auto mb-4 animate-spin text-primary" />
          <h1 className="text-2xl font-semibold mb-2">Confirming your payment…</h1>
          <p className="text-muted-foreground">This usually takes a few seconds.</p>
        </>)}
        {status === 'paid' && (<>
          <CheckCircle2 className="w-14 h-14 mx-auto mb-4 text-emerald-500" />
          <h1 className="text-3xl font-semibold mb-2">Booking confirmed{name ? `, ${name.split(' ')[0]}` : ''}!</h1>
          <p className="text-muted-foreground mb-6">We've received your payment. The Tunevio team will reach out to confirm the schedule.</p>
          <Button asChild><Link to="/home">Back to home</Link></Button>
        </>)}
        {status === 'pending' && (<>
          <h1 className="text-2xl font-semibold mb-2">Payment confirmation pending</h1>
          <p className="text-muted-foreground mb-6">Your booking has not been confirmed as paid yet. If you already paid, do not pay again while confirmation is pending.</p>
          <Button asChild><Link to="/home">Back to home</Link></Button>
        </>)}
        {status === 'unknown' && (<>
          <h1 className="text-2xl font-semibold mb-2">No session info</h1>
          <p className="text-muted-foreground mb-6">We couldn't find a payment session in the URL.</p>
          <Button asChild><Link to="/home">Back to home</Link></Button>
        </>)}
        {status === 'error' && (<>
          <h1 className="text-2xl font-semibold mb-2">Booking confirmation unavailable</h1>
          <p className="text-muted-foreground mb-6">Check the original payment link and sign in with the account that owns this booking.</p>
          <Button asChild><Link to="/home">Back to Tunevio</Link></Button>
        </>)}
      </div>
    </div>
  );
}
