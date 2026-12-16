import { checkoutBelongsToBooking, isSettledLiveBookingPayment, readBookingPaymentMetadata } from './booking-payment';
import type { BookingTable } from './booking-packages';

type PaidCheckout = {
  id: string; metadata?: Record<string, string> | null; mode?: string | null; livemode?: boolean | null;
  payment_status?: string | null; payment_intent?: unknown; amount_total?: number | null;
};
export type BookingConfirmation = 'confirmed' | 'already_confirmed' | 'not_settled' | 'unmatched';
const TABLES: BookingTable[] = ['studio_bookings', 'block_bookings'];

/**
 * Marks the booking a settled live checkout paid for as confirmed, once.
 * Shared by the payment notification, the return page and reopened links.
 * Throws on a failed write so the payment provider retries the notification.
 */
export async function confirmBookingPayment(db: any, session: PaidCheckout): Promise<BookingConfirmation> {
  if (!isSettledLiveBookingPayment(session)) return 'not_settled';
  const ref = readBookingPaymentMetadata(session.metadata);
  let match: { table: BookingTable; id: string } | null = null;
  for (const table of ref ? [ref.table] : TABLES) {
    const read = db.from(table).select('id, stripe_session_id');
    const { data: row, error } = await (ref ? read.eq('id', ref.bookingId) : read.eq('stripe_session_id', session.id)).maybeSingle();
    if (error) throw new Error(`Booking lookup failed: ${error.message}`);
    if (row && checkoutBelongsToBooking(session, table, row)) { match = { table, id: row.id }; break; }
  }
  if (!match) return 'unmatched';
  const intent = session.payment_intent;
  const { data: saved, error } = await db.from(match.table)
    .update({
      status: 'confirmed',
      stripe_payment_intent_id: typeof intent === 'string' ? intent : (intent as { id?: string } | null)?.id ?? null,
      amount_paid_cents: session.amount_total ?? null,
      paid_at: new Date().toISOString(),
    })
    .eq('id', match.id).is('paid_at', null)
    .select('id').maybeSingle();
  if (error) throw new Error(`Booking confirmation failed: ${error.message}`);
  return saved ? 'confirmed' : 'already_confirmed';
}
