import { createFileRoute, Link } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import {
  Mic,
  Star,
  CheckCircle2,
  CalendarDays,
  LockKeyhole,
  Search,
  Music2,
  CreditCard,
  Tv,
  Megaphone,
  ChartNoAxesColumnIncreasing,
  ArrowRight,
} from "lucide-react";
import { ArtistDashboardShell } from "@/components/artist/ArtistDashboardShell";
import { MicDropBookingStatus } from "@/components/artist/MicDropBookingStatus";
import { MicDropCountdown } from "@/components/artist/MicDropCountdown";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { SignedImg } from "@/components/ui/signed-img";
import { useAuth } from "@/lib/auth-context";
import { getMyMicDrop, startMicDropCheckout, checkMicDropPayment } from "@/lib/mic-drop.functions";
import { MIC_DROP_PACKAGES, formatMicDropDate } from "@/lib/mic-drop";
import { getPublicMicDropSchedule } from "@/lib/events.functions";
import { getStripeEnvironment } from "@/lib/stripe";
import { useDigitalPurchasesAvailable, assertDigitalPurchaseAllowed } from "@/lib/purchase-policy";
import studioImage from "@/assets/mic-drop-studio.jpg";
import noCoSignLogo from "@/assets/no-co-sign-logo.png.asset.json";
import { toast } from "sonner";

export const Route = createFileRoute("/mic-drop-booking")({
  head: () => ({
    meta: [
      { title: "Mic Drop Booking — Tunevio Artist Dashboard" },
      {
        name: "description",
        content:
          "Book your Tunevio Mic Drop performance with an existing profile song and view your booking confirmation.",
      },
      { property: "og:title", content: "Mic Drop Booking — Tunevio" },
      {
        property: "og:description",
        content: "Choose your performance package and track your Mic Drop booking.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: MicDropBookingPage,
});

function MicDropBookingPage() {
  const auth = useAuth();
  if (auth.loading || auth.rolesLoading)
    return (
      <p role="status" className="p-8">
        Loading Mic Drop Booking…
      </p>
    );
  if (!auth.user || (!auth.roles.includes("artist") && !auth.roles.includes("admin")))
    return (
      <ArtistDashboardShell>
        <h1 className="text-3xl font-bold">Mic Drop Booking</h1>
        <Button asChild className="mt-6">
          <Link to="/signup" search={{ as: "artist" }}>
            Sign up as an artist
          </Link>
        </Button>
      </ArtistDashboardShell>
    );
  return <BookingContent />;
}

function BookingContent() {
  const auth = useAuth();
  const read = useServerFn(getMyMicDrop);
  const start = useServerFn(startMicDropCheckout);
  const check = useServerFn(checkMicDropPayment);
  const qc = useQueryClient();
  const query = useQuery({ queryKey: ["my-mic-drop"], queryFn: () => read() });
  const schedule = useQuery({
    queryKey: ["public-mic-drop-schedule"], queryFn: () => getPublicMicDropSchedule(),
    staleTime: 30_000, refetchInterval: 60_000,
  });
  const [packageId, setPackageId] = useState("mic_drop_150");
  const [trackId, setTrackId] = useState("");
  const [search, setSearch] = useState("");
  const available = useDigitalPurchasesAvailable();
  const event = schedule.data;
  const tracks = (query.data?.tracks ?? []).filter((t) =>
    t.title.toLowerCase().includes(search.toLowerCase()),
  );
  const selectedTrack = query.data?.tracks.find((t) => t.id === trackId);
  const checkout = useMutation({
    mutationFn: async () => {
      assertDigitalPurchaseAllowed();
      if (!event || !trackId) throw new Error("Select a song and wait for the event schedule");
      return start({
        data: {
          packageId: packageId as "mic_drop_150" | "mic_drop_300",
          trackId,
          eventId: event.id,
          environment: getStripeEnvironment(),
          returnUrl: window.location.origin + "/mic-drop-booking",
        },
      });
    },
    onSuccess: (r) => {
      window.location.assign(r.url);
    },
    onError: (e) => {
      toast.error(e.message);
      void qc.invalidateQueries({ queryKey: ["my-mic-drop"] });
    },
  });
  useEffect(() => {
    const sessionId = new URLSearchParams(window.location.search).get("session_id");
    const booking = query.data?.bookings.find(
      (b) => b.stripe_session_id === sessionId && !b.paid_at,
    );
    if (!sessionId || !booking) return;
    void check({ data: { bookingId: booking.id } })
      .then((r) => {
        if (r.status === "confirmed") toast.success("Your Mic Drop booking is confirmed");
        return qc.invalidateQueries({ queryKey: ["my-mic-drop"] });
      })
      .catch((e) => toast.error(e.message));
    window.history.replaceState(null, "", window.location.pathname);
  }, [query.data, check, qc]);
  return (
    <ArtistDashboardShell>
      <div className="mic-drop-layout mic-drop-gold mx-auto max-w-[1440px]">
        <div className="min-w-0">
          <header className="mic-drop-cover relative isolate overflow-hidden border-b border-border">
            <img
              src={studioImage}
              alt="Silver recording studio microphone with electric-blue lighting"
              width={1536}
              height={768}
              className="absolute inset-0 -z-10 h-full w-full object-cover object-right"
            />
            <img
              src={noCoSignLogo.url}
              alt="NO CO-SIGN BWF Media TV"
              width={1254}
              height={1254}
              className="mic-drop-logo"
            />
            <div className="mic-drop-cover-copy">
              <p className="text-sm font-bold text-primary">STEP IN FRONT OF THE MIC</p>
              <h1 className="mt-2 text-5xl font-extrabold text-brand-silver sm:text-6xl">
                MIC DROP
                <span className="mt-1 block text-4xl italic text-primary sm:text-5xl">Booking</span>
              </h1>
              <p className="mt-5 max-w-[280px] text-sm leading-relaxed">
                Step in front of the mic, deliver your verse or song, and put your performance in
                front of the world.
              </p>
            </div>
            <div className="mt-6 flex flex-wrap gap-4 pb-6 text-[10px] font-semibold uppercase">
              <span className="flex items-center gap-2">
                <Tv className="h-7 w-7 text-primary" />
                Professional
                <br />
                video production
              </span>
              <span className="flex items-center gap-2">
                <Megaphone className="h-7 w-7 text-primary" />
                Promoted on
                <br />
                BWFMedia TV
              </span>
              <span className="flex items-center gap-2">
                <ChartNoAxesColumnIncreasing className="h-7 w-7 text-primary" />
                Shared across
                <br />
                all platforms
              </span>
            </div>
          </header>
          <section className="py-6">
            <h2 className="mb-5 text-sm font-bold">CHOOSE YOUR PERFORMANCE PACKAGE</h2>
            <div className="grid gap-4 sm:grid-cols-2">
              {MIC_DROP_PACKAGES.map((pkg, i) => (
                <article
                  key={pkg.id}
                  className={`relative rounded-lg border p-5 ${packageId === pkg.id ? "border-primary bg-primary/5" : "border-border bg-card"}`}
                >
                  {i === 0 && (
                    <span className="absolute -top-3 left-1/2 -translate-x-1/2 whitespace-nowrap rounded-md border border-primary bg-background px-3 py-1 text-[10px] font-bold">
                      MOST POPULAR
                    </span>
                  )}
                  <div className="flex items-center gap-3">
                    <span className="grid h-12 w-12 shrink-0 place-items-center rounded-full border border-brand-silver/40 text-brand-silver">
                      {i === 0 ? <Mic /> : <Star />}
                    </span>
                    <div>
                      <h3 className="text-base font-bold uppercase">{pkg.label}</h3>
                      <p className="mt-1 text-2xl font-bold text-primary">
                        ${pkg.amountCents / 100}
                      </p>
                    </div>
                  </div>
                  <ul className="my-5 space-y-2 text-xs text-muted-foreground">
                    {pkg.features.map((f) => (
                      <li key={f} className="flex gap-2">
                        <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-primary" />
                        {f}
                      </li>
                    ))}
                  </ul>
                  <Button
                    className="w-full"
                    variant={packageId === pkg.id ? "default" : "outline"}
                    aria-pressed={packageId === pkg.id}
                    onClick={() => setPackageId(pkg.id)}
                  >
                    {packageId === pkg.id ? "Selected Package" : "Select Package"}
                  </Button>
                </article>
              ))}
            </div>
          </section>
          <section className="border-t border-border py-5">
            <h2 className="mb-5 text-sm font-bold">YOUR MIC DROP</h2>
            <ol className="grid grid-cols-3 gap-4 text-center sm:grid-cols-5">
              {[
                { icon: Mic, label: "Book" },
                { icon: Music2, label: "Submit song" },
                { icon: CreditCard, label: "Pay" },
                { icon: CheckCircle2, label: "Perform" },
                { icon: ChartNoAxesColumnIncreasing, label: "Get promoted" },
              ].map((step, i) => (
                <li key={step.label} className="text-xs">
                  <step.icon className="mx-auto mb-3 h-8 w-8 text-primary" />
                  <span className="font-semibold">
                    {i + 1}. {step.label}
                  </span>
                </li>
              ))}
            </ol>
          </section>
          <MicDropBookingStatus expanded />
        </div>
        <aside className="min-w-0 space-y-4">
          <section className="border-b border-border pb-5">
            <h2 className="mb-4 flex items-center gap-2 text-sm font-bold">
              <CalendarDays className="h-5 w-5 text-primary" />
              PRESET EVENT SCHEDULE
            </h2>
            <div className="rounded-lg border border-border bg-card p-5">
              <LockKeyhole className="mb-3 h-6 w-6 text-primary" />
              {event ? (
                <>
                  <h3 className="font-semibold">{event.title}</h3>
                  <p className="mt-3 text-sm">{formatMicDropDate(event.starts_at)}</p>
                  {event.location && (
                    <p className="mt-2 text-sm text-muted-foreground">{event.location}</p>
                  )}
                </>
              ) : (
                <p className="text-sm text-muted-foreground">
                  {schedule.isPending ? "Loading schedule…" : schedule.isError ? "Event schedule temporarily unavailable" : "Next event schedule coming soon"}
                </p>
              )}
              <p className="mt-3 text-xs text-muted-foreground">
                Schedule set by Tunevio · Central Time
              </p>
              <div className="mt-5 border-t border-border pt-5">
                <MicDropCountdown startsAt={event?.starts_at ?? null} />
              </div>
            </div>
          </section>
          <form
            className="space-y-4"
            onSubmit={(e) => {
              e.preventDefault();
              checkout.mutate();
            }}
          >
            <h2 className="text-sm font-bold">START YOUR BOOKING</h2>
            <label className="block text-sm" htmlFor="mic-drop-song-search">
              Your profile songs
            </label>
            <div className="relative">
              <Search className="absolute left-3 top-3 h-4 w-4 text-muted-foreground" />
              <Input
                id="mic-drop-song-search"
                placeholder="Search your songs"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="pl-9"
              />
            </div>
            <div
              role="radiogroup"
              aria-label="Select your profile song"
              className="max-h-64 overflow-y-auto rounded-lg border border-border"
            >
              {tracks.map((t) => (
                <label
                  key={t.id}
                  className={`flex cursor-pointer items-center gap-3 border-b border-border p-3 last:border-0 ${trackId === t.id ? "bg-primary/10" : "bg-card"}`}
                >
                  <input
                    type="radio"
                    name="profile-song"
                    value={t.id}
                    checked={trackId === t.id}
                    onChange={() => setTrackId(t.id)}
                    className="h-4 w-4 accent-primary"
                  />
                  <div className="grid h-10 w-10 shrink-0 place-items-center overflow-hidden rounded bg-muted">
                    {t.cover_url ? (
                      <SignedImg
                        src={t.cover_url}
                        alt=""
                        displayWidth={40}
                        className="h-full w-full object-contain"
                      />
                    ) : (
                      <Music2 className="h-4 w-4 text-muted-foreground" />
                    )}
                  </div>
                  <span className="min-w-0 break-words text-sm">{t.title}</span>
                </label>
              ))}
              {tracks.length === 0 && (
                <p className="p-4 text-sm text-muted-foreground">
                  {query.isPending
                    ? "Loading songs…"
                    : search
                      ? "No matching songs"
                      : "No profile songs yet"}
                </p>
              )}
            </div>
            <label className="block text-sm" htmlFor="mic-drop-package">
              Selected package
            </label>
            <select
              id="mic-drop-package"
              value={packageId}
              onChange={(e) => setPackageId(e.target.value)}
              className="h-11 w-full rounded-md border border-input bg-background px-3 text-base"
            >
              {MIC_DROP_PACKAGES.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.label} · ${p.amountCents / 100}
                </option>
              ))}
            </select>
            {selectedTrack && (
              <p className="break-words text-sm text-muted-foreground">
                Selected song: <span className="text-foreground">{selectedTrack.title}</span>
              </p>
            )}
            {query.isError && (
              <p role="alert" className="text-sm text-destructive">
                Booking details could not load.
              </p>
            )}
            {checkout.isError && (
              <p role="alert" className="text-sm text-destructive">
                {checkout.error.message}
              </p>
            )}
            <Button
              type="submit"
              className="h-12 w-full"
              disabled={!event || !trackId || checkout.isPending || !available}
            >
              <CreditCard className="h-4 w-4" />
              {checkout.isPending ? "Opening checkout…" : "Submit Song & Pay"}
              <ArrowRight className="h-4 w-4" />
            </Button>
          </form>
          {auth.roles.includes("admin") && (
            <Button asChild variant="outline" className="w-full">
              <Link to="/admin/mic-drop-bookings">
                <CalendarDays className="h-4 w-4" />
                Manage event schedule
              </Link>
            </Button>
          )}
        </aside>
      </div>
    </ArtistDashboardShell>
  );
}
