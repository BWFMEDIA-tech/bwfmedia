import type Stripe from "stripe";
import { CART_KIND } from "./cart-policy";

export type CartPaymentResult =
  | { kind: "cart"; status: "paid" | "processing" | "failed" }
  | { kind: "other_checkout" }
  | { kind: "error" };

/** Receipt capability is the high-entropy Stripe session ID, never a customer email. */
export async function readCartPayment(stripe: Stripe, sessionId: string, environment: "sandbox" | "live"): Promise<CartPaymentResult> {
  const session = await stripe.checkout.sessions.retrieve(sessionId);
  if (session.id !== sessionId || session.livemode !== (environment === "live")) return { kind: "error" };
  const metadata = session.metadata ?? {};
  if (session.mode !== "payment" || (Object.keys(metadata).length > 0 && metadata["kind"] !== CART_KIND)) {
    return { kind: "other_checkout" };
  }
  const items = await stripe.checkout.sessions.listLineItems(sessionId, { limit: 100 });
  // Creation limits must not invalidate an already-issued receipt. Keep catalog,
  // integer quantity, complete-list and payment/mode verification intact.
  if (items.has_more || items.data.length === 0 || items.data.some(item =>
    !Number.isSafeInteger(item.quantity) || (item.quantity ?? 0) < 1 ||
    !item.price || item.price.type !== "one_time" || !item.price.lookup_key
  )) return { kind: "other_checkout" };
  if (session.status === "complete" && session.payment_status === "paid") return { kind: "cart", status: "paid" };
  if (session.status === "expired") return { kind: "cart", status: "failed" };
  return { kind: "cart", status: "processing" };
}