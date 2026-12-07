import { useServerFn } from "@tanstack/react-start";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import { Mic, ArrowRight, RefreshCw, Music2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { SignedImg } from "@/components/ui/signed-img";
import { getMyMicDrop, checkMicDropPayment, resumeMicDropPayment } from "@/lib/mic-drop.functions";
import { assertDigitalPurchaseAllowed, useDigitalPurchasesAvailable } from "@/lib/purchase-policy";
import { micDropStatus, micDropPackage, formatMicDropDate } from "@/lib/mic-drop";
import { toast } from "sonner";

export function MicDropBookingStatus({ expanded = false }: { expanded?: boolean }) {
  const read = useServerFn(getMyMicDrop);
  const check = useServerFn(checkMicDropPayment);
  const resume = useServerFn(resumeMicDropPayment);
  const purchasesAvailable = useDigitalPurchasesAvailable();
  const qc = useQueryClient();
  const query = useQuery({
    queryKey: ["my-mic-drop"],
    queryFn: () => read(),
    refetchInterval: 30000,
  });
  const refresh = useMutation({
    mutationFn: (bookingId: string) => check({ data: { bookingId } }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["my-mic-drop"] }),
    onError: (e) => toast.error(e.message),
  });
  const pay = useMutation({
    mutationFn: (bookingId: string) => {
      assertDigitalPurchaseAllowed();
      return resume({ data: { bookingId } });
    },
    onSuccess: (r) => window.location.assign(r.url),
    onError: (e) => toast.error(e.message),
  });
  const bookings = expanded
    ? (query.data?.bookings ?? [])
    : (query.data?.bookings ?? []).slice(0, 1);
  return (
    <section className="rounded-lg border border-border bg-card p-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="flex items-center gap-2 text-lg font-semibold">
          <Mic className="h-5 w-5 text-primary" /> Mic Drop Booking
        </h2>
        <Button asChild variant="outline" size="sm">
          <Link to="/mic-drop-booking">
            {bookings.length ? "View booking" : "Book now"}
            <ArrowRight className="h-4 w-4" />
          </Link>
        </Button>
      </div>
      {query.isPending ? (
        <p className="mt-4 text-muted-foreground" role="status">
          Loading bookings…
        </p>
      ) : query.isError ? (
        <p className="mt-4 text-destructive" role="alert">
          Bookings could not load.
        </p>
      ) : bookings.length === 0 ? (
        <p className="mt-4 text-sm text-muted-foreground">Not Submitted</p>
      ) : (
        <div className="mt-4 divide-y divide-border">
          {bookings.map((b) => (
            <article key={b.id} className="py-4 first:pt-0">
              <div className="flex items-start gap-3">
                <div className="grid h-16 w-16 shrink-0 place-items-center overflow-hidden rounded-md bg-muted">
                  {b.mic_drop_artwork ? (
                    <SignedImg
                      src={b.mic_drop_artwork}
                      alt={b.mic_drop_song_title ?? "Selected song"}
                      displayWidth={64}
                      data-crop="cover" className="tv-square-artwork h-full w-full object-cover"
                    />
                  ) : (
                    <Music2 className="text-muted-foreground" />
                  )}
                </div>
                <div className="min-w-0">
                  <h3 className="break-words font-semibold">{b.mic_drop_song_title}</h3>
                  <p className="text-sm text-primary">
                    {micDropPackage(b.package_id ?? "").label} · $
                    {micDropPackage(b.package_id ?? "").amountCents / 100}
                  </p>
                  <p className="mt-1 text-xs text-muted-foreground">
                    {b.event_starts_at ? formatMicDropDate(b.event_starts_at) : `${b.preferred_date} · ${b.preferred_time.replace("America/Chicago", "Central Time")}`}
                  </p>
                </div>
              </div>
              <dl className="mt-3 grid grid-cols-2 gap-x-3 gap-y-2 text-sm">
                <dt className="text-muted-foreground">Submission status</dt>
                <dd>{micDropStatus(b.status)}</dd>
                <dt className="text-muted-foreground">Payment status</dt>
                <dd>
                  {b.paid_at
                    ? "Paid"
                    : b.status === "payment_failed"
                      ? "Payment Failed"
                      : "Pending Payment"}
                  {b.mic_drop_environment === "sandbox" ? " (test)" : ""}
                </dd>
                <dt className="text-muted-foreground">Booking confirmation</dt>
                <dd className="break-all">
                  {b.paid_at ? `MD-${b.id.slice(0, 8).toUpperCase()}` : "Awaiting payment"}
                </dd>
              </dl>
              {!b.paid_at && (
                <Button
                  variant="ghost"
                  size="sm"
                  className="mt-2"
                  disabled={refresh.isPending}
                  onClick={() => refresh.mutate(b.id)}
                >
                  <RefreshCw className="h-4 w-4" />
                  Check payment status
                </Button>
              )}
              {b.status === "awaiting_payment" && purchasesAvailable && (
                <Button
                  variant="outline"
                  size="sm"
                  className="mt-2"
                  disabled={pay.isPending}
                  onClick={() => pay.mutate(b.id)}
                >
                  Continue payment
                  <ArrowRight className="h-4 w-4" />
                </Button>
              )}
            </article>
          ))}
        </div>
      )}
    </section>
  );
}
