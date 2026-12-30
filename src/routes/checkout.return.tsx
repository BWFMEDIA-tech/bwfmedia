import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { CheckCircle2, Loader2, RefreshCw } from "lucide-react";
import { useCart } from "@/contexts/CartContext";
import { useAuth } from "@/lib/auth-context";
import {
  confirmTunevioCheckout,
  TUNEVIO_PLANS,
  type TunevioPlanId,
} from "@/lib/tunevio-subscriptions.functions";
import { Button } from "@/components/ui/button";
import { confirmPwywCheckout } from "@/lib/pwyw.functions";
import { confirmCartPayment } from "@/lib/cart-payment.functions";
import { celebrateListener, isActiveListenerConfirmation } from "@/lib/listener-celebration";

export const Route = createFileRoute("/checkout/return")({
  validateSearch: (search: Record<string, unknown>): { session_id?: string } => ({
    session_id: typeof search.session_id === "string" ? search.session_id : undefined,
  }),
  head: () => ({
    meta: [
      { title: "Checkout Confirmation — Tunevio" },
      { name: "description", content: "Confirm your Tunevio purchase and membership." },
      { property: "og:title", content: "Checkout Confirmation — Tunevio" },
      { property: "og:description", content: "Confirm your Tunevio purchase and membership." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: CheckoutReturn,
});

type ReturnState =
  | { status: "verifying" }
  | { status: "missing" }
  | { status: "signin" }
  | { status: "generic" }
  | { status: "cart_processing" }
  | { status: "cart_failed" }
  | { status: "error"; message: string }
  | { status: "pwyw_paid"; productTitle: string }
  | { status: "pwyw_processing" }
  | { status: "plan"; planType: string; subscriptionStatus: string; priceCents: number | null; renewalDate: string | null; cancelAtPeriodEnd: boolean };

function CheckoutReturn() {
  const { session_id: sessionId } = Route.useSearch();
  const { clear } = useCart();
  const { user, loading: authLoading } = useAuth();
  const confirmCart = useServerFn(confirmCartPayment);
  const confirmMusic = useServerFn(confirmPwywCheckout);
  const confirmPlan = useServerFn(confirmTunevioCheckout);
  const [attempt, setAttempt] = useState(0);
  const [state, setState] = useState<ReturnState>({ status: sessionId ? "verifying" : "missing" });

  useEffect(() => {
    if (!sessionId) {
      setState({ status: "missing" });
      return;
    }
    if (authLoading) return;
    let active = true;
    setState({ status: "verifying" });
    const checkoutInput = { sessionId, environment: sessionId.startsWith("cs_test_") ? "sandbox" as const : "live" as const };
    void (async () => {
      const cart = await confirmCart({ data: checkoutInput });
      if (!active) return;
      if (cart.kind === "cart") {
        if (cart.status === "paid") {
          clear();
          setState({ status: "generic" });
        } else setState({ status: cart.status === "processing" ? "cart_processing" : "cart_failed" });
        return;
      }
      if (cart.kind === "error") {
        setState({ status: "error", message: "We could not verify this payment reference. Please check your original checkout link." });
        return;
      }
      if (!user) {
        setState({ status: "signin" });
        return;
      }
      const music = await confirmMusic({ data: checkoutInput });
      if (!active) return;
      if (music.kind === "error") {
        setState({ status: "error", message: music.error });
        return;
      }
      if (music.kind === "pwyw_purchase") {
        setState(music.status === "paid" ? { status: "pwyw_paid", productTitle: music.productTitle } : { status: "pwyw_processing" });
        return;
      }
      const result = await confirmPlan({ data: checkoutInput });
      if (!active) return;
      if (result.kind === "other_checkout") {
        setState({ status: "generic" });
      } else if (result.kind === "error") {
        setState({ status: "error", message: result.error });
      } else {
        if (result.subscription.role === "listener" && !isActiveListenerConfirmation(result.subscription.plan_type, result.subscription.status)) {
          setState({ status: "error", message: "Your subscription is not active yet. Check again after payment verification; do not pay again." });
          return;
        }
        setState({
          status: "plan",
          planType: result.subscription.plan_type,
          subscriptionStatus: result.subscription.status,
          priceCents: result.subscription.price_cents,
          renewalDate: result.subscription.renewal_date,
          cancelAtPeriodEnd: result.subscription.cancel_at_period_end,
        });
      }
    })().catch((error: unknown) => {
      if (active) setState({
        status: "error",
        message: error instanceof Error ? error.message : "We could not confirm this checkout.",
      });
    });

    return () => { active = false; };
  }, [sessionId, user, authLoading, attempt, clear, confirmCart, confirmMusic, confirmPlan]);

  const plan = state.status === "plan"
    ? TUNEVIO_PLANS[state.planType as TunevioPlanId]
    : undefined;
  const listenerSuccess = state.status === "plan" && isActiveListenerConfirmation(state.planType, state.subscriptionStatus);
  useEffect(() => {
    if (listenerSuccess && sessionId && user) celebrateListener(`paid:${user.id}:${sessionId}`, "paid");
  }, [listenerSuccess, sessionId, user?.id]);

  return (
    <div className="flex min-h-[70vh] items-center justify-center bg-background px-5 py-16 text-foreground">
      <div className={`w-full max-w-lg rounded-2xl border border-border bg-card p-7 text-center shadow-2xl sm:p-10 ${listenerSuccess ? "listener-confirmation" : ""}`}>
        {state.status === "verifying" ? (
          <>
            <Loader2 className="mx-auto mb-6 h-14 w-14 animate-spin text-primary" />
            <h1 className="text-3xl font-bold">Confirming your checkout</h1>
            <p className="mt-4 text-sm leading-6 text-muted-foreground">
              We’re securely checking the payment status of your checkout.
            </p>
          </>
        ) : state.status === "plan" ? (
          <>
            <CheckCircle2 className={`mx-auto mb-6 h-16 w-16 text-primary ${listenerSuccess ? "listener-confirmation-check" : ""}`} />
            <p className="mb-2 text-xs font-semibold uppercase tracking-[0.25em] text-primary">Payment confirmed</p>
            <h1 className="text-3xl font-bold sm:text-4xl">{listenerSuccess ? "Welcome to Tunevio Premium!" : `Welcome to ${plan?.label ?? state.planType}`}</h1>
            <p className="mt-4 text-sm leading-6 text-muted-foreground">
              {listenerSuccess ? "Your subscription is confirmed and active." : "Your Tunevio membership is active and ready to use."}
            </p>
            <div className="my-7 rounded-xl border border-primary/30 bg-background p-5">
              <div className="text-xl font-semibold">{plan?.label ?? state.planType}</div>
              {state.priceCents != null && (
                <div className="mt-1 text-muted-foreground">${(state.priceCents / 100).toFixed(2)}/month</div>
              )}
              {state.renewalDate && (
                <div className="mt-2 text-xs text-muted-foreground">
                  {state.cancelAtPeriodEnd ? "Ends" : "Renews"} {new Date(state.renewalDate).toLocaleDateString()}
                </div>
              )}
            </div>
            <div className="flex flex-col gap-3 sm:flex-row sm:justify-center">
              <Button asChild className={`min-h-12 rounded-full px-6 ${listenerSuccess ? "listener-confirmation-primary" : ""}`}>
                <Link to={listenerSuccess ? "/home" : "/settings/billing"}>{listenerSuccess ? "Start Listening" : "View my billing"}</Link>
              </Button>
              <Button asChild variant="outline" className="min-h-12 rounded-full px-6">
                <Link to={listenerSuccess ? "/settings/billing" : "/home"}>{listenerSuccess ? "View My Billing" : "Back to Tunevio"}</Link>
              </Button>
            </div>
          </>
        ) : state.status === "pwyw_paid" ? (
          <>
            <CheckCircle2 className="mx-auto mb-6 h-16 w-16 text-primary" />
            <p className="mb-2 text-xs font-semibold uppercase tracking-[0.25em] text-primary">Payment confirmed</p>
            <h1 className="text-3xl font-bold sm:text-4xl">Your music is ready</h1>
            <p className="mt-4 text-sm leading-6 text-muted-foreground">
              {state.productTitle} is now in your Library. You can stream or download it without paying again.
            </p>
            <div className="mt-7 flex flex-col gap-3 sm:flex-row sm:justify-center">
              <Button asChild className="min-h-12 rounded-full px-6">
                <Link to="/library" search={{ session_id: sessionId ?? "" }}>Open my purchases</Link>
              </Button>
              <Button asChild variant="outline" className="min-h-12 rounded-full px-6">
                <Link to="/music-store">Back to Music Store</Link>
              </Button>
            </div>
          </>
        ) : state.status === "pwyw_processing" ? (
          <>
            <Loader2 className="mx-auto mb-6 h-14 w-14 text-primary" />
            <h1 className="text-3xl font-bold">Payment is processing</h1>
            <p className="my-7 text-sm leading-6 text-muted-foreground">
              Stripe has not confirmed this payment yet. Your music will unlock after confirmation; no second payment is needed.
            </p>
            <div className="flex flex-col gap-3 sm:flex-row sm:justify-center">
              <Button onClick={() => setAttempt((value) => value + 1)} className="min-h-12 rounded-full px-6">
                <RefreshCw /> Check again
              </Button>
              <Button asChild variant="outline" className="min-h-12 rounded-full px-6">
                <Link to="/library" search={{ session_id: sessionId ?? "" }}>Open my purchases</Link>
              </Button>
            </div>
          </>
        ) : state.status === "cart_processing" || state.status === "cart_failed" ? (
          <>
            <h1 className="text-3xl font-bold">{state.status === "cart_processing" ? "Payment is processing" : "Checkout expired"}</h1>
            <p className="my-7 text-sm leading-6 text-muted-foreground">
              {state.status === "cart_processing" ? "Your payment has not been confirmed yet. Check again before making another payment." : "This checkout did not complete. Your cart has been kept."}
            </p>
            <Button onClick={() => setAttempt(value => value + 1)} variant="outline"><RefreshCw /> Check again</Button>
          </>
        ) : state.status === "generic" ? (
          <>
            <CheckCircle2 className="mx-auto mb-6 h-16 w-16 text-primary" />
            <h1 className="text-3xl font-bold sm:text-4xl">Payment complete</h1>
            <p className="my-7 text-sm leading-6 text-muted-foreground">
              Thank you. Your Tunevio payment was completed successfully.
            </p>
            <Button asChild className="min-h-12 rounded-full px-8">
              <Link to="/home">Back to Tunevio</Link>
            </Button>
          </>
        ) : state.status === "signin" ? (
          <>
            <h1 className="text-3xl font-bold">Sign in to confirm your purchase</h1>
            <p className="my-7 text-sm leading-6 text-muted-foreground">
              Use the same Tunevio account you used during checkout.
            </p>
            <Button asChild className="min-h-12 rounded-full px-8">
              <Link to="/login" search={{ next: `/checkout/return?session_id=${encodeURIComponent(sessionId ?? "")}` }}>Sign in</Link>
            </Button>
          </>
        ) : state.status === "missing" ? (
          <>
            <h1 className="text-3xl font-bold">Checkout reference missing</h1>
            <p className="my-7 text-sm leading-6 text-muted-foreground">
              Open your billing settings to check your current Tunevio plan.
            </p>
            <Button asChild className="min-h-12 rounded-full px-8">
              <Link to="/settings/billing">Open billing</Link>
            </Button>
          </>
        ) : (
          <>
            <h1 className="text-3xl font-bold">We couldn’t confirm this checkout</h1>
            <p className="mt-4 text-sm leading-6 text-muted-foreground">{state.message}</p>
            <p className="mb-7 mt-2 text-sm leading-6 text-muted-foreground">
              Try again using your original checkout link. If you already paid, do not pay again while confirmation is pending.
            </p>
            <div className="flex flex-col gap-3 sm:flex-row sm:justify-center">
              <Button onClick={() => setAttempt((value) => value + 1)} className="min-h-12 rounded-full px-6">
                <RefreshCw /> Try again
              </Button>
              <Button asChild variant="outline" className="min-h-12 rounded-full px-6">
                <Link to="/settings/billing">Open billing</Link>
              </Button>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
