import { describe, expect, it, vi } from "vitest";
import type Stripe from "stripe";
import { readCartPayment } from "./cart-payment.server";

const base = {
  id: "cs_test_receipt", mode: "payment", livemode: false, status: "complete", payment_status: "paid",
  metadata: { kind: "merch_cart" }, customer_details: { email: "private@example.com", address: "private-address" }, customer: "private-customer",
};
const line = { quantity: 1, price: { type: "one_time", lookup_key: "tee_black" } };
function mockStripe(session: object = base, lines: object[] = [line]) {
  const retrieve = vi.fn(async () => session);
  const listLineItems = vi.fn(async () => ({ data: lines, has_more: false }));
  const stripe = { checkout: { sessions: { retrieve, listLineItems } } } as unknown as Stripe;
  return { stripe, retrieve, listLineItems };
}
describe("Guest cart verified receipt", () => {
  it("confirms only the verified paid cart without private data", async () => {
    const { stripe } = mockStripe();
    const result = await readCartPayment(stripe, base.id, "sandbox");
    expect(result).toEqual({ kind: "cart", status: "paid" });
    expect(JSON.stringify(result)).not.toContain("private");
  });
  it("recognizes legacy cart sessions with empty metadata and catalog prices", async () => {
    const { stripe } = mockStripe({ ...base, metadata: {} });
    expect(await readCartPayment(stripe, base.id, "sandbox")).toEqual({ kind: "cart", status: "paid" });
  });
  it("does not call incomplete or unpaid checkout paid", async () => {
    const { stripe } = mockStripe({ ...base, status: "open", payment_status: "unpaid" });
    expect(await readCartPayment(stripe, base.id, "sandbox")).toEqual({ kind: "cart", status: "processing" });
  });
  it("reports expired checkout without confirmation", async () => {
    const { stripe } = mockStripe({ ...base, status: "expired", payment_status: "unpaid" });
    expect(await readCartPayment(stripe, base.id, "sandbox")).toEqual({ kind: "cart", status: "failed" });
  });
  it("rejects mismatched test/live mode", async () => {
    const { stripe } = mockStripe();
    expect(await readCartPayment(stripe, base.id, "live")).toEqual({ kind: "error" });
  });
  it("rejects a mismatched session identity", async () => {
    const { stripe } = mockStripe();
    expect(await readCartPayment(stripe, "cs_test_other", "sandbox")).toEqual({ kind: "error" });
  });
  it.each(["pwyw_purchase", "store_order", "tip", "tunevio_subscription"])("does not expose or activate %s through guest cart", async kind => {
    const { stripe, listLineItems } = mockStripe({ ...base, metadata: { kind } });
    expect(await readCartPayment(stripe, base.id, "sandbox")).toEqual({ kind: "other_checkout" });
    expect(listLineItems).not.toHaveBeenCalled();
  });
  it("keeps membership confirmation in the protected flow", async () => {
    const { stripe } = mockStripe({ ...base, mode: "subscription" });
    expect(await readCartPayment(stripe, base.id, "sandbox")).toEqual({ kind: "other_checkout" });
  });
  it("does not recognize arbitrary unmarked payments", async () => {
    const { stripe } = mockStripe({ ...base, metadata: {} }, [{ ...line, price: { type: "one_time", lookup_key: null } }]);
    expect(await readCartPayment(stripe, base.id, "sandbox")).toEqual({ kind: "other_checkout" });
  });
  it("rejects empty line items", async () => {
    const { stripe } = mockStripe(base, []);
    expect(await readCartPayment(stripe, base.id, "sandbox")).toEqual({ kind: "other_checkout" });
  });
  it("rejects recurring line items", async () => {
    const { stripe } = mockStripe(base, [{ ...line, price: { type: "recurring", lookup_key: "plan" } }]);
    expect(await readCartPayment(stripe, base.id, "sandbox")).toEqual({ kind: "other_checkout" });
  });
});
describe("historical receipt quantities", () => {
  it("confirms the maximum paid new cart for a guest", async () => {
    const { stripe } = mockStripe(base, [{ ...line, quantity: 10 }, { ...line, quantity: 10 }]);
    expect(await readCartPayment(stripe, base.id, "sandbox")).toEqual({ kind: "cart", status: "paid" });
  });
  it.each([[11], [10, 10, 1], Array.from({ length: 21 }, () => 1)].map(quantities => ({ quantities })))("confirms paid older carts beyond today's creation limits $quantities", async ({ quantities }) => {
    const { stripe } = mockStripe(base, quantities.map(quantity => ({ ...line, quantity })));
    expect(await readCartPayment(stripe, base.id, "sandbox")).toEqual({ kind: "cart", status: "paid" });
  });
  it("confirms a paid legacy unmarked cart beyond today's limits", async () => {
    const { stripe } = mockStripe({ ...base, metadata: {} }, [{ ...line, quantity: 11 }]);
    expect(await readCartPayment(stripe, base.id, "sandbox")).toEqual({ kind: "cart", status: "paid" });
  });
  it("confirms live receipts without mixing payment modes", async () => {
    const id = "cs_live_receipt";
    const { stripe } = mockStripe({ ...base, id, livemode: true }, [{ ...line, quantity: 11 }]);
    expect(await readCartPayment(stripe, id, "live")).toEqual({ kind: "cart", status: "paid" });
  });
  it("does not clear an unpaid older cart", async () => {
    const { stripe } = mockStripe({ ...base, payment_status: "unpaid" }, [{ ...line, quantity: 11 }]);
    expect(await readCartPayment(stripe, base.id, "sandbox")).toEqual({ kind: "cart", status: "processing" });
  });
  it.each([[0], [-1], [1.5]].map(quantities => ({ quantities })))("rejects invalid receipt quantities $quantities", async ({ quantities }) => {
    const { stripe } = mockStripe(base, quantities.map(quantity => ({ ...line, quantity })));
    expect(await readCartPayment(stripe, base.id, "sandbox")).toEqual({ kind: "other_checkout" });
  });
  it("does not accept truncated line item results", async () => {
    const { stripe, listLineItems } = mockStripe();
    listLineItems.mockResolvedValue({ data: [line], has_more: true });
    expect(await readCartPayment(stripe, base.id, "sandbox")).toEqual({ kind: "other_checkout" });
  });
});
