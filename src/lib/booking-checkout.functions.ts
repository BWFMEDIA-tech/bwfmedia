import { createServerFn } from '@tanstack/react-start';
import { z } from 'zod';
import type { StripeEnv } from '@/lib/stripe.server';
import { BOOKING_PACKAGES } from '@/lib/booking-packages';
import { validateReturnUrl } from '@/lib/validate-return-url';
import { requireSupabaseAuth } from '@/integrations/supabase/auth-middleware';
import { canAccessBooking } from '@/lib/booking-access';
import { bookingPaymentMetadata, checkoutBelongsToBooking, isSettledLiveBookingPayment } from '@/lib/booking-payment';

const Schema = z.object({
  bookingId: z.string().uuid(),
  packageId: z.string().min(1).max(60),
  returnUrl: z.string().url().refine((u) => {
    try { validateReturnUrl(u); return true; } catch { return false; }
  }, { message: 'returnUrl must be on the application domain' }),
  environment: z.enum(['sandbox', 'live']) as z.ZodType<StripeEnv>,
});

export const createBookingCheckout = createServerFn({ method: 'POST' })
  .middleware([requireSupabaseAuth])
  .inputValidator((data) => Schema.parse(data))
  .handler(async ({ data, context }) => {
    const pkg = BOOKING_PACKAGES[data.packageId];
    if (!pkg) throw new Error('Unknown package');

    const { data: isAdmin, error: roleError } = await context.supabase.rpc('has_role', { _user_id: context.userId, _role: 'admin' });
    if (roleError) throw new Error('Booking is unavailable');
    const { supabaseAdmin } = await import('@/integrations/supabase/client.server');
    const supabase = supabaseAdmin;
    const { data: booking, error } = await supabase.from(pkg.table)
      .select('id, user_id, email, full_name, status, stripe_session_id, package_id, paid_at, stripe_payment_intent_id')
      .eq('id', data.bookingId).maybeSingle();
    if (error || !booking) throw new Error('Booking is unavailable');
    const { verifiedBookingIdentity } = await import('@/lib/booking-access.server');
    const identity = isAdmin
      ? { id: context.userId, email: null, emailConfirmed: false }
      : await verifiedBookingIdentity(context.supabase, context.userId);
    if (!canAccessBooking(pkg.table, booking, identity, isAdmin === true)) throw new Error('Booking is unavailable');

    if (booking.paid_at || booking.stripe_payment_intent_id || booking.status === 'confirmed' || booking.status === 'delivered') {
      throw new Error('Booking is already paid');
    }
    const { createStripeClient } = await import('@/lib/stripe.server');
    const stripe = createStripeClient(data.environment);
    if (booking.status === 'awaiting_payment' && booking.stripe_session_id && booking.package_id === pkg.id) {
      const original = await stripe.checkout.sessions.retrieve(booking.stripe_session_id);
      const sameBooking = original.livemode === (data.environment === 'live') && original.mode === 'payment' &&
        checkoutBelongsToBooking(original, pkg.table, booking);
      if (sameBooking && original.status === 'open' && original.client_secret) return original.client_secret;
      // The payment already settled but its confirmation never arrived: confirm it now instead of leaving it waiting.
      if (sameBooking && original.status === 'complete' && isSettledLiveBookingPayment(original)) {
        const { confirmBookingPayment } = await import('@/lib/booking-payment.server');
        await confirmBookingPayment(supabase, original);
        throw new Error('Booking is already paid');
      }
      throw new Error('The original checkout is no longer available. Please check your booking payment status.');
    }
    // Ownership/idempotency guard: only allow checkout creation for fresh,
    // unpaid bookings. Prevents an attacker who guesses a booking UUID from
    // overwriting an in-progress legitimate Stripe session or mutating
    // package/amount fields on an existing booking.
    if (booking.status !== 'pending' || booking.stripe_session_id) {
      throw new Error('Checkout already started for this booking. Please use the original payment link or contact support.');
    }

    const prices = await stripe.prices.list({ lookup_keys: [pkg.id], limit: 1 });
    const stripePrice = prices.data[0];
    if (!stripePrice || !stripePrice.active || stripePrice.type !== 'one_time' ||
      stripePrice.unit_amount !== pkg.amountCents || stripePrice.currency !== 'usd') throw new Error('Booking price is unavailable');

    // Booking contact email is not a billing ownership credential, even for admin-assisted bookings.
    const { resolveBillingCustomer } = await import('@/lib/billing-ownership.server');
    const customerId = await resolveBillingCustomer(stripe, context, data.environment);

    const bookingDetails = bookingPaymentMetadata({ table: pkg.table, bookingId: booking.id, packageId: pkg.id });
    const session = await stripe.checkout.sessions.create({
      line_items: [{ price: stripePrice.id, quantity: 1 }],
      mode: 'payment',
      ui_mode: 'embedded_page',
      return_url: data.returnUrl,
      customer: customerId,
      metadata: bookingDetails,
      payment_intent_data: { metadata: bookingDetails },
    }, { idempotencyKey: `booking:${data.environment}:${booking.id}:${pkg.id}:${context.userId}` });

    let save = supabase
      .from(pkg.table)
      .update({
        ...(!isAdmin && booking.user_id === null ? { user_id: context.userId } : {}),
        status: 'awaiting_payment',
        package_id: pkg.id,
        amount_cents: pkg.amountCents,
        stripe_session_id: session.id,
      })
      .eq('id', booking.id).eq('status', 'pending')
      .is('stripe_session_id', null).is('paid_at', null).is('stripe_payment_intent_id', null);
    save = booking.user_id === null ? save.is('user_id', null) : save.eq('user_id', booking.user_id);
    const saved = await save.select('id').maybeSingle();
    if (saved.error || !saved.data || !session.client_secret) {
      // A concurrent attempt must not replace the first saved checkout.
      const current = await supabase.from(pkg.table).select('stripe_session_id').eq('id', booking.id).maybeSingle();
      if (current.data?.stripe_session_id !== session.id) await stripe.checkout.sessions.expire(session.id).catch(() => {});
      throw new Error('Could not save checkout. Please reopen your original booking payment link.');
    }

    return session.client_secret;
  });

export const getBookingByStripeSession = createServerFn({ method: 'GET' })
  .middleware([requireSupabaseAuth])
  .inputValidator((data: { sessionId: string }) => {
    if (!/^cs_(test|live)_[A-Za-z0-9]+$/.test(data.sessionId)) throw new Error('Invalid session id');
    return data;
  })
  .handler(async ({ data, context }) => {
    const { data: isAdmin, error: roleError } = await context.supabase.rpc('has_role', { _user_id: context.userId, _role: 'admin' });
    if (roleError) return null;
    const { supabaseAdmin } = await import('@/integrations/supabase/client.server');
    const supabase = supabaseAdmin;
    const { verifiedBookingIdentity } = await import('@/lib/booking-access.server');
    const identity = isAdmin
      ? { id: context.userId, email: null, emailConfirmed: false }
      : await verifiedBookingIdentity(context.supabase, context.userId);
    for (const table of ['studio_bookings', 'block_bookings'] as const) {
      const readRow = () => supabase
        .from(table)
        .select('id, user_id, full_name, email, status, package_id, amount_cents, amount_paid_cents, paid_at')
        .eq('stripe_session_id', data.sessionId).maybeSingle();
      let { data: row } = await readRow();
      if (row && canAccessBooking(table, row, identity, isAdmin === true)) {
        // A real payment can settle before its confirmation arrives. Check it with the
        // payment provider so a paid booking never keeps showing as waiting.
        if (row.status === 'awaiting_payment' && !row.paid_at && data.sessionId.startsWith('cs_live_')) {
          try {
            const { createStripeClient } = await import('@/lib/stripe.server');
            const session = await createStripeClient('live').checkout.sessions.retrieve(data.sessionId);
            const { confirmBookingPayment } = await import('@/lib/booking-payment.server');
            if (checkoutBelongsToBooking(session, table, { id: row.id, stripe_session_id: data.sessionId }) &&
              (await confirmBookingPayment(supabase, session)) !== 'not_settled') {
              const fresh = await readRow();
              if (fresh.data) row = fresh.data;
            }
          } catch (error) { console.error('Booking payment check failed', error); }
        }
        const { user_id: _owner, ...booking } = row;
        return { table, booking };
      }
    }
    return null;
  });