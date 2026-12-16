import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  from: vi.fn(), identity: vi.fn(), resolveCustomer: vi.fn(),
  create: vi.fn(), retrieve: vi.fn(), expire: vi.fn(), prices: vi.fn(),
}));
vi.mock("@tanstack/react-start", () => ({ createServerFn: () => {
  const builder = { middleware: () => builder, inputValidator: () => builder, handler: (fn: unknown) => fn };
  return builder;
} }));
vi.mock("@/integrations/supabase/auth-middleware", () => ({ requireSupabaseAuth: {} }));
vi.mock("@/integrations/supabase/client.server", () => ({ supabaseAdmin: { from: mocks.from } }));
vi.mock("@/lib/booking-access.server", () => ({ verifiedBookingIdentity: mocks.identity }));
vi.mock("@/lib/billing-ownership.server", () => ({ resolveBillingCustomer: mocks.resolveCustomer }));
vi.mock("@/lib/stripe.server", () => ({ createStripeClient: () => ({
  prices: { list: mocks.prices }, checkout: { sessions: { create: mocks.create, retrieve: mocks.retrieve, expire: mocks.expire } },
}) }));
import { createBookingCheckout, getBookingByStripeSession } from "./booking-checkout.functions";

type Row = { id: string; user_id: string | null; email: string; full_name: string; status: string; stripe_session_id: string | null; package_id: string | null; paid_at: string | null; stripe_payment_intent_id: string | null };
type Handler = (input: { data: { bookingId?: string; packageId?: string; sessionId?: string; environment?: string; returnUrl?: string }; context: { userId: string; supabase: unknown } }) => Promise<unknown>;
const context = { userId: "buyer", supabase: { rpc: async () => ({ data: false, error: null }) } };
const input = { data: { bookingId: "booking", packageId: "studio_1hr", environment: "sandbox", returnUrl: "https://tunevio.com/pay/return" }, context };
let row: Row;
let writes: Partial<Row>[];
let saveFails: boolean;

beforeEach(() => {
  vi.clearAllMocks();
  writes = []; saveFails = false;
  row = { id: "booking", user_id: null, email: "buyer@example.com", full_name: "Buyer", status: "pending", stripe_session_id: null, package_id: null, paid_at: null, stripe_payment_intent_id: null };
  mocks.identity.mockResolvedValue({ id: "buyer", email: row.email, emailConfirmed: true });
  mocks.resolveCustomer.mockResolvedValue("owned-customer");
  mocks.prices.mockResolvedValue({ data: [{ id: "price_studio", active: true, type: "one_time", unit_amount: 15000, currency: "usd" }] });
  mocks.create.mockResolvedValue({ id: "cs_test_new", client_secret: "checkout-secret" });
  mocks.expire.mockResolvedValue({});
  mocks.from.mockImplementation((table: string) => {
    let patch: Partial<Row> | null = null;
    const filters: [string, unknown][] = [];
    const chain = {
      select: (_cols: string) => chain,
      eq: (key: string, value: unknown) => { filters.push([key, value]); return chain; },
      is: (key: string, value: unknown) => { filters.push([key, value]); return chain; },
      update: (value: Partial<Row>) => { patch = value; return chain; },
      maybeSingle: async () => {
        if (table !== "studio_bookings" || filters.some(([key, value]) => row[key as keyof Row] !== value)) return { data: null, error: null };
        if (patch) {
          if (saveFails) return { data: null, error: { message: "write failed" } };
          writes.push(patch); Object.assign(row, patch);
        }
        return { data: { ...row }, error: null };
      },
    };
    return chain;
  });
});

describe("Studio checkout and confirmation ownership", () => {
  it("recovers the matching unowned pending booking and starts checkout", async () => {
    expect(await (createBookingCheckout as unknown as Handler)(input)).toBe("checkout-secret");
    expect(row.user_id).toBe("buyer");
    expect(row.status).toBe("awaiting_payment");
    expect(mocks.resolveCustomer).toHaveBeenCalledWith(expect.anything(), context, "sandbox");
  });
  it("denies mismatched verified email without creating or changing payment", async () => {
    mocks.identity.mockResolvedValue({ id: "buyer", email: "wrong@example.com", emailConfirmed: true });
    await expect((createBookingCheckout as unknown as Handler)(input)).rejects.toThrow("Booking is unavailable");
    expect(writes).toEqual([]); expect(mocks.create).not.toHaveBeenCalled();
  });
  it("denies unverified email recovery", async () => {
    mocks.identity.mockResolvedValue({ id: "buyer", email: row.email, emailConfirmed: false });
    await expect((createBookingCheckout as unknown as Handler)(input)).rejects.toThrow("Booking is unavailable");
    expect(mocks.create).not.toHaveBeenCalled();
  });
  it("never overwrites an existing owner", async () => {
    row.user_id = "someone-else";
    await expect((createBookingCheckout as unknown as Handler)(input)).rejects.toThrow("Booking is unavailable");
    expect(writes).toEqual([]);
  });
  it.each(["confirmed", "delivered", "cancelled"])("leaves %s bookings unchanged", async status => {
    row.status = status;
    const before = { ...row };
    await expect((createBookingCheckout as unknown as Handler)(input)).rejects.toThrow();
    expect(row).toEqual(before); expect(mocks.create).not.toHaveBeenCalled();
  });
  it("reads a matching settled legacy booking without changing it", async () => {
    row.status = "confirmed"; row.stripe_session_id = "cs_test_paid"; row.paid_at = "2026-11-01T00:00:00Z";
    const before = { ...row };
    const result = await (getBookingByStripeSession as unknown as Handler)({ data: { sessionId: row.stripe_session_id }, context });
    expect(result).toMatchObject({ table: "studio_bookings", booking: { status: "confirmed" } });
    expect(row).toEqual(before); expect(writes).toEqual([]);
  });
  it("denies other users' confirmation reads", async () => {
    row.user_id = "other"; row.stripe_session_id = "cs_test_other";
    expect(await (getBookingByStripeSession as unknown as Handler)({ data: { sessionId: row.stripe_session_id }, context })).toBeNull();
  });
  it("checks failed checkout persistence and never returns an unsaved secret", async () => {
    saveFails = true;
    await expect((createBookingCheckout as unknown as Handler)(input)).rejects.toThrow("Could not save checkout");
    expect(row.status).toBe("pending"); expect(mocks.expire).toHaveBeenCalledWith("cs_test_new");
  });
  it("resumes an existing owned unpaid session without rewriting the booking", async () => {
    Object.assign(row, { user_id: "buyer", status: "awaiting_payment", stripe_session_id: "cs_test_original", package_id: "studio_1hr" });
    mocks.retrieve.mockResolvedValue({ status: "open", livemode: false, mode: "payment", metadata: { bookingId: row.id, bookingTable: "studio_bookings" }, client_secret: "original-secret" });
    expect(await (createBookingCheckout as unknown as Handler)(input)).toBe("original-secret");
    expect(writes).toEqual([]); expect(mocks.create).not.toHaveBeenCalled();
  });
  it("reopens a payment link sent before booking details were attached", async () => {
    Object.assign(row, { user_id: "buyer", status: "awaiting_payment", stripe_session_id: "cs_test_original", package_id: "studio_1hr" });
    mocks.retrieve.mockResolvedValue({ id: "cs_test_original", status: "open", livemode: false, mode: "payment", metadata: {}, client_secret: "original-secret" });
    expect(await (createBookingCheckout as unknown as Handler)(input)).toBe("original-secret");
  });
  it("refuses a saved checkout whose details name another booking", async () => {
    Object.assign(row, { user_id: "buyer", status: "awaiting_payment", stripe_session_id: "cs_test_original", package_id: "studio_1hr" });
    mocks.retrieve.mockResolvedValue({ id: "cs_test_original", status: "open", livemode: false, mode: "payment", metadata: { bookingId: "22222222-2222-4222-8222-222222222222", bookingTable: "studio_bookings" }, client_secret: "original-secret" });
    await expect((createBookingCheckout as unknown as Handler)(input)).rejects.toThrow("no longer available");
  });
  it("confirms a paid live booking on the return page instead of leaving it waiting", async () => {
    Object.assign(row, { id: "11111111-1111-4111-8111-111111111111", user_id: "buyer", status: "awaiting_payment", stripe_session_id: "cs_live_paid", package_id: "studio_1hr" });
    mocks.retrieve.mockResolvedValue({ id: "cs_live_paid", status: "complete", livemode: true, mode: "payment", payment_status: "paid", payment_intent: "pi_1", amount_total: 15000, metadata: { bookingId: row.id, bookingTable: "studio_bookings", packageId: "studio_1hr" } });
    const result = await (getBookingByStripeSession as unknown as Handler)({ data: { sessionId: "cs_live_paid" }, context });
    expect(result).toMatchObject({ booking: { status: "confirmed", amount_paid_cents: 15000 } });
    expect(row.stripe_payment_intent_id).toBe("pi_1");
  });
  it("never confirms a booking from a test payment", async () => {
    Object.assign(row, { user_id: "buyer", status: "awaiting_payment", stripe_session_id: "cs_test_paid", package_id: "studio_1hr" });
    const result = await (getBookingByStripeSession as unknown as Handler)({ data: { sessionId: "cs_test_paid" }, context });
    expect(result).toMatchObject({ booking: { status: "awaiting_payment" } });
    expect(mocks.retrieve).not.toHaveBeenCalled(); expect(writes).toEqual([]);
  });
});
