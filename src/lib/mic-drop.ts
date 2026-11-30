export const MIC_DROP_PACKAGES = [
  {
    id: "mic_drop_150",
    label: "3-Minute Mic Drop",
    amountCents: 15000,
    features: [
      "Up to 3 minutes performance",
      "Professional video production",
      "Featured on BWFMedia TV",
      "Shared on Instagram & Facebook",
      "Included in Tunevio promotions",
    ],
  },
  {
    id: "mic_drop_300",
    label: "Featured Mic Drop",
    amountCents: 30000,
    features: [
      "Up to 5 minutes performance",
      "Premium video production",
      "Top placement on BWFMedia TV",
      "Cross-platform promotion",
      "Featured in newsletter & more",
    ],
  },
] as const;
export function micDropPackage(id: string) {
  const pkg = MIC_DROP_PACKAGES.find((p) => p.id === id);
  if (!pkg) throw new Error("Invalid Mic Drop package");
  return pkg;
}
export function micDropStatus(status: string | null) {
  if (!status) return "Not Submitted";
  return (
    (
      {
        pending: "Submitted",
        awaiting_payment: "Pending Payment",
        payment_failed: "Payment Failed",
        confirmed: "Confirmed",
        delivered: "Event Completed",
      } as Record<string, string>
    )[status] ?? "Submitted"
  );
}
export function formatMicDropDate(value: string) {
  return (
    new Intl.DateTimeFormat("en-US", {
      dateStyle: "full",
      timeStyle: "short",
      timeZone: "America/Chicago",
    }).format(new Date(value)) + " Central Time"
  );
}
export function centralDateTimeToISO(value: string) {
  if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(value))
    throw new Error("Choose a valid Central Time date and time");
  const local = Date.parse(value + "Z");
  let instant = local;
  const formatter = new Intl.DateTimeFormat("sv-SE", {
    timeZone: "America/Chicago",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  });
  for (let i = 0; i < 3; i++) {
    const shown = formatter.format(new Date(instant)).replace(" ", "T");
    instant += local - Date.parse(shown + "Z");
  }
  if (formatter.format(new Date(instant)).replace(" ", "T") !== value)
    throw new Error("This Central Time does not exist due to daylight saving");
  return new Date(instant).toISOString();
}
export function validMicDropPayment(
  session: {
    id: string;
    payment_status: string;
    livemode: boolean;
    amount_total: number | null;
    currency: string | null;
    metadata: Record<string, string> | null;
  },
  booking: {
    id: string;
    user_id: string | null;
    package_id: string | null;
    amount_cents: number | null;
    stripe_session_id: string | null;
    mic_drop_environment: string | null;
  },
) {
  return (
    session.id === booking.stripe_session_id &&
    session.payment_status === "paid" &&
    session.livemode === (booking.mic_drop_environment === "live") &&
    session.amount_total === booking.amount_cents &&
    session.currency === "usd" &&
    session.metadata?.["kind"] === "mic_drop" &&
    session.metadata?.["bookingId"] === booking.id &&
    session.metadata?.["userId"] === booking.user_id &&
    session.metadata?.["packageId"] === booking.package_id
  );
}
