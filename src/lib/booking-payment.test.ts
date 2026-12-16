import { describe, expect, it } from 'vitest';
import { bookingPaymentMetadata, checkoutBelongsToBooking, isSettledLiveBookingPayment, readBookingPaymentMetadata } from './booking-payment';
import { confirmBookingPayment } from './booking-payment.server';

const id = '11111111-1111-4111-8111-111111111111';
const other = '22222222-2222-4222-8222-222222222222';
const details = bookingPaymentMetadata({ table: 'block_bookings', bookingId: id, packageId: 'otb_podcast' });
const paid = { id: 'cs_live_a', livemode: true, mode: 'payment', payment_status: 'paid', payment_intent: 'pi_a', amount_total: 50000 };

type Row = { id: string; stripe_session_id: string | null; paid_at: string | null; status: string; amount_paid_cents?: number | null };
function database(rows: Record<string, Row[]>, failWrite = false) {
  return { from: (table: string) => {
    const filters: [string, unknown][] = []; let patch: Partial<Row> | null = null;
    const chain = {
      select: () => chain, update: (value: Partial<Row>) => { patch = value; return chain; },
      eq: (k: string, v: unknown) => { filters.push([k, v]); return chain; }, is: (k: string, v: unknown) => { filters.push([k, v]); return chain; },
      maybeSingle: async () => {
        const row = (rows[table] ?? []).find(r => filters.every(([k, v]) => r[k as keyof Row] === v));
        if (patch && failWrite) return { data: null, error: { message: 'down' } };
        if (row && patch) Object.assign(row, patch);
        return { data: row ?? null, error: null };
      },
    };
    return chain;
  } };
}

describe('booking payment details', () => {
  it('reads back exactly what checkout wrote', () =>
    expect(readBookingPaymentMetadata(details)).toEqual({ table: 'block_bookings', bookingId: id, packageId: 'otb_podcast' }));
  it('rejects unknown tables and malformed booking ids', () => {
    expect(readBookingPaymentMetadata({ bookingTable: 'profiles', bookingId: id })).toBeNull();
    expect(readBookingPaymentMetadata({ bookingTable: 'studio_bookings', bookingId: 'x,or(id.neq.1)' })).toBeNull();
  });
  it('matches older links only through the checkout saved on the booking', () => {
    expect(checkoutBelongsToBooking({ id: 'cs_live_a', metadata: {} }, 'studio_bookings', { id, stripe_session_id: 'cs_live_a' })).toBe(true);
    expect(checkoutBelongsToBooking({ id: 'cs_live_b', metadata: {} }, 'studio_bookings', { id, stripe_session_id: 'cs_live_a' })).toBe(false);
  });
  it('never matches details naming another booking or another kind of purchase', () => {
    expect(checkoutBelongsToBooking({ id: 'cs_live_a', metadata: details }, 'block_bookings', { id: other, stripe_session_id: 'cs_live_a' })).toBe(false);
    expect(checkoutBelongsToBooking({ id: 'cs_live_a', metadata: { ...details, kind: 'mic_drop' } }, 'block_bookings', { id, stripe_session_id: 'cs_live_a' })).toBe(false);
  });
  it('treats only settled real payments as paid', () => {
    expect(isSettledLiveBookingPayment(paid)).toBe(true);
    expect(isSettledLiveBookingPayment({ ...paid, livemode: false })).toBe(false);
    expect(isSettledLiveBookingPayment({ ...paid, payment_status: 'unpaid' })).toBe(false);
  });
});

describe('booking payment confirmation', () => {
  it('confirms the booking named by the payment', async () => {
    const rows = { block_bookings: [{ id, stripe_session_id: 'cs_live_a', paid_at: null, status: 'awaiting_payment' }] };
    expect(await confirmBookingPayment(database(rows), { ...paid, metadata: details })).toBe('confirmed');
    expect(rows.block_bookings[0]).toMatchObject({ status: 'confirmed', amount_paid_cents: 50000 });
  });
  it('confirms a booking paid through a link sent before details were attached', async () => {
    const rows = { studio_bookings: [{ id, stripe_session_id: 'cs_live_a', paid_at: null, status: 'awaiting_payment' }] };
    expect(await confirmBookingPayment(database(rows), { ...paid, metadata: {} })).toBe('confirmed');
    expect(rows.studio_bookings[0]?.status).toBe('confirmed');
  });
  it('leaves an already paid booking untouched when the notice repeats', async () => {
    const rows = { block_bookings: [{ id, stripe_session_id: 'cs_live_a', paid_at: '2026-12-01T00:00:00Z', status: 'delivered' }] };
    expect(await confirmBookingPayment(database(rows), { ...paid, metadata: details })).toBe('already_confirmed');
    expect(rows.block_bookings[0]?.status).toBe('delivered');
  });
  it('does not confirm test payments', async () => {
    const rows = { block_bookings: [{ id, stripe_session_id: 'cs_test_a', paid_at: null, status: 'awaiting_payment' }] };
    expect(await confirmBookingPayment(database(rows), { ...paid, id: 'cs_test_a', livemode: false, metadata: details })).toBe('not_settled');
    expect(rows.block_bookings[0]?.status).toBe('awaiting_payment');
  });
  it('fails loudly when the booking cannot be saved, so the notice is retried', async () => {
    const rows = { block_bookings: [{ id, stripe_session_id: 'cs_live_a', paid_at: null, status: 'awaiting_payment' }] };
    await expect(confirmBookingPayment(database(rows, true), { ...paid, metadata: details })).rejects.toThrow('Booking confirmation failed');
  });
});
