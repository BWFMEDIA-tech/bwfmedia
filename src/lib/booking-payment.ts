import type { BookingTable } from './booking-packages';

/**
 * The one description of a Studio or Block booking carried by its payment.
 * Checkout creation, reopening a payment link and payment confirmation all
 * encode and decode through here, so they can never disagree.
 */
export type BookingPaymentRef = { table: BookingTable; bookingId: string; packageId: string | null };
type Metadata = Record<string, string | null | undefined> | null | undefined;
type CheckoutLike = { id?: string | null; metadata?: Metadata; mode?: string | null; livemode?: boolean | null; payment_status?: string | null };

const BOOKING_ID = /^[A-Za-z0-9-]{1,64}$/;

export function bookingPaymentMetadata(ref: { table: BookingTable; bookingId: string; packageId: string }): Record<string, string> {
  return { bookingTable: ref.table, bookingId: ref.bookingId, packageId: ref.packageId };
}

/** Returns null for payments that carry no (or malformed) booking details. */
export function readBookingPaymentMetadata(metadata: Metadata): BookingPaymentRef | null {
  const table = metadata?.['bookingTable'];
  const bookingId = metadata?.['bookingId'];
  if ((table !== 'studio_bookings' && table !== 'block_bookings') || !bookingId || !BOOKING_ID.test(bookingId)) return null;
  return { table, bookingId, packageId: metadata?.['packageId'] || null };
}

/**
 * A checkout belongs to a booking when its details name that booking, or, for
 * links created before those details existed, when it is the checkout saved
 * on the booking itself. Details naming another booking never match.
 */
export function checkoutBelongsToBooking(
  session: CheckoutLike,
  table: BookingTable,
  booking: { id: string; stripe_session_id?: string | null },
): boolean {
  if (session.metadata?.['kind']) return false; // Mic Drop and other purchases confirm elsewhere.
  const ref = readBookingPaymentMetadata(session.metadata);
  if (ref) return ref.table === table && ref.bookingId === booking.id;
  const named = session.metadata?.['bookingTable'] || session.metadata?.['bookingId'];
  return !named && !!session.id && session.id === booking.stripe_session_id;
}

/** Only settled, real-money one-time payments confirm a booking; test payments never do. */
export function isSettledLiveBookingPayment(session: CheckoutLike): boolean {
  return session.livemode === true && session.mode === 'payment' && session.payment_status === 'paid';
}
