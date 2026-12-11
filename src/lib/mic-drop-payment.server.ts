import type Stripe from "stripe";
import { validMicDropPayment } from "./mic-drop";
export async function recordMicDropPayment(
  sb: any,
  session: Stripe.Checkout.Session,
  environment: "sandbox" | "live",
) {
  const { data: booking, error } = await sb
    .from("block_bookings")
    .select("id,user_id,package_id,amount_cents,stripe_session_id,mic_drop_environment,status")
    .eq("stripe_session_id", session.id)
    .eq("mic_drop_environment", environment)
    .not("mic_drop_event_id", "is", null)
    .maybeSingle();
  if (error || !booking) throw new Error("Mic Drop payment could not be matched");
  if (!validMicDropPayment(session, booking))
    throw new Error("Mic Drop payment verification failed");
  if (["confirmed", "delivered"].includes(booking.status)) return;
  const intent =
    typeof session.payment_intent === "string"
      ? session.payment_intent
      : session.payment_intent?.id;
  if (!intent) throw new Error("Payment is not complete");
  const result = await sb
    .from("block_bookings")
    .update({
      status: "confirmed",
      paid_at: new Date().toISOString(),
      amount_paid_cents: session.amount_total,
      stripe_payment_intent_id: intent,
    })
    .eq("id", booking.id)
    .eq("stripe_session_id", session.id)
    .in("status", ["pending", "awaiting_payment", "payment_failed"]);
  if (result.error) throw new Error("Could not save booking confirmation");
}
