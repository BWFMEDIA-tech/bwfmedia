import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { micDropPackage, centralDateTimeToISO } from "./mic-drop";
import { dedupeArtistTracks } from "./artist-profile-tracks";
import { validateReturnUrl } from "./validate-return-url";

export const getMyMicDrop = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const [events, bookings, tracks, roles] = await Promise.all([
      context.supabase
        .from("events")
        .select("id,title,starts_at,location,mic_drop_timezone")
        .eq("mic_drop_booking_enabled", true)
        .eq("status", "scheduled")
        .gt("starts_at", new Date().toISOString())
        .order("starts_at")
        .limit(1),
      context.supabase
        .from("block_bookings")
        .select(
          "id,mic_drop_event_id,package_id,mic_drop_song_title,mic_drop_artwork,preferred_date,preferred_time,status,amount_paid_cents,paid_at,mic_drop_environment,stripe_session_id",
        )
        .eq("user_id", context.userId)
        .not("mic_drop_event_id", "is", null)
        .order("created_at", { ascending: false })
        .limit(30),
      context.supabase
        .from("play_tracks")
        .select("id,title,cover_url,stream_id,created_at,artist_user_id,audio_url,source_track_id")
        .eq("artist_user_id", context.userId)
        .order("created_at", { ascending: false })
        .limit(500),
      context.supabase.rpc("has_role", { _user_id: context.userId, _role: "artist" }),
    ]);
    if (events.error || bookings.error || tracks.error || roles.error)
      throw new Error("Mic Drop Booking is unavailable");
    return {
      event: events.data?.[0] ?? null,
      bookings: await withCurrentEventTimes(context.supabase, bookings.data ?? []),
      tracks: dedupeArtistTracks(tracks.data ?? [], null).map(({ id, title, cover_url }) => ({
        id,
        title,
        cover_url,
      })),
      artist: roles.data,
    };
  });

export const startMicDropCheckout = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) =>
    z
      .object({
        packageId: z.enum(["mic_drop_150", "mic_drop_300"]),
        trackId: z.string().uuid(),
        eventId: z.string().uuid(),
        environment: z.enum(["sandbox", "live"]),
        returnUrl: z.string().url(),
      })
      .parse(d),
  )
  .handler(async ({ context, data }) => {
    validateReturnUrl(data.returnUrl);
    const [artist, admin, event, track, profile] = await Promise.all([
      context.supabase.rpc("has_role", { _user_id: context.userId, _role: "artist" }),
      context.supabase.rpc("has_role", { _user_id: context.userId, _role: "admin" }),
      context.supabase
        .from("events")
        .select("id,title,starts_at,location,mic_drop_timezone")
        .eq("id", data.eventId)
        .eq("mic_drop_booking_enabled", true)
        .eq("status", "scheduled")
        .gt("starts_at", new Date().toISOString())
        .maybeSingle(),
      context.supabase
        .from("play_tracks")
        .select("id,title,cover_url")
        .eq("id", data.trackId)
        .eq("artist_user_id", context.userId)
        .maybeSingle(),
      context.supabase
        .from("profiles")
        .select("display_name")
        .eq("id", context.userId)
        .maybeSingle(),
    ]);
    if (artist.error || admin.error || (!artist.data && !admin.data))
      throw new Error("Artist access required");
    if (event.error || !event.data) throw new Error("The scheduled event is no longer available");
    if (track.error || !track.data) throw new Error("Select a song from your own profile");
    const { createStripeClient } = await import("./stripe.server");
    const stripe = createStripeClient(data.environment);
    const pkg = micDropPackage(data.packageId);
    const prices = await stripe.prices.list({ lookup_keys: [pkg.id], active: true, limit: 1 });
    const price = prices.data[0];
    if (
      !price ||
      price.unit_amount !== pkg.amountCents ||
      price.currency !== "usd" ||
      price.recurring
    )
      throw new Error("This package is not available for payment yet");
    const { resolveBillingCustomer } = await import("./billing-ownership.server");
    const customer = await resolveBillingCustomer(stripe, context, data.environment);
    const { supabaseAdmin: sb } = await import("@/integrations/supabase/client.server");
    // Serialize repeated clicks by reusing the same owned pending event/song/package booking.
    const existing = await context.supabase
      .from("block_bookings")
      .select("id,stripe_session_id,status")
      .eq("user_id", context.userId)
      .eq("mic_drop_event_id", data.eventId)
      .eq("mic_drop_track_id", data.trackId)
      .eq("package_id", pkg.id)
      .eq("mic_drop_environment", data.environment)
      .in("status", ["pending", "awaiting_payment"])
      .order("created_at", { ascending: false })
      .limit(1)
      .maybeSingle();
    let booking = existing.data;
    if (booking?.stripe_session_id) {
      const session = await stripe.checkout.sessions.retrieve(booking.stripe_session_id);
      if (session.status === "open" && session.url) return { url: session.url };
      throw new Error("View this booking to check its payment status before trying again");
    }
    if (!booking) {
      const inserted = await sb
        .from("block_bookings")
        .insert({
          user_id: context.userId,
          full_name: profile.data?.display_name ?? "Artist",
          email: typeof context.claims?.email === "string" ? context.claims.email : "",
          shoot_type: "Mic Drop",
          location: event.data.location ?? "Tunevio",
          preferred_date: event.data.starts_at.slice(0, 10),
          preferred_time: "Admin preset",
          package_id: pkg.id,
          amount_cents: pkg.amountCents,
          mic_drop_event_id: data.eventId,
          mic_drop_track_id: track.data.id,
          mic_drop_environment: data.environment,
        })
        .select("id,stripe_session_id,status")
        .single();
      if (inserted.error || !inserted.data) throw new Error("Could not submit your booking");
      booking = inserted.data;
    }
    const id = booking.id;
    const url = new URL(data.returnUrl);
    url.pathname = "/mic-drop-booking";
    url.search = "";
    const metadata = { kind: "mic_drop", bookingId: id, userId: context.userId, packageId: pkg.id };
    try {
      const session = await stripe.checkout.sessions.create(
        {
          customer,
          mode: "payment",
          line_items: [{ price: price.id, quantity: 1 }],
          metadata,
          payment_intent_data: { metadata },
          success_url: `${url.origin}${url.pathname}?session_id={CHECKOUT_SESSION_ID}`,
          cancel_url: `${url.origin}${url.pathname}?cancelled=1`,
        },
        { idempotencyKey: `mic-drop-${id}` },
      );
      const saved = await sb
        .from("block_bookings")
        .update({ status: "awaiting_payment", stripe_session_id: session.id })
        .eq("id", id)
        .eq("status", "pending");
      if (saved.error) throw new Error("Could not save payment details");
      if (!session.url) throw new Error("Checkout unavailable");
      return { url: session.url };
    } catch (error) {
      await sb
        .from("block_bookings")
        .update({ status: "payment_failed" })
        .eq("id", id)
        .eq("status", "pending");
      throw new Error(
        "Checkout could not start. Your booking details are saved; no payment was confirmed.",
      );
    }
  });

export const checkMicDropPayment = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({ bookingId: z.string().uuid() }).parse(d))
  .handler(async ({ data, context }) => {
    const { data: booking, error } = await context.supabase
      .from("block_bookings")
      .select("id,stripe_session_id,mic_drop_environment,status")
      .eq("id", data.bookingId)
      .eq("user_id", context.userId)
      .not("mic_drop_event_id", "is", null)
      .maybeSingle();
    if (error || !booking) throw new Error("Booking unavailable");
    if (!booking.stripe_session_id) return { status: booking.status };
    const environment = booking.mic_drop_environment;
    if (environment !== "sandbox" && environment !== "live")
      throw new Error("Payment mode unavailable");
    const { createStripeClient } = await import("./stripe.server");
    const session = await createStripeClient(environment).checkout.sessions.retrieve(
      booking.stripe_session_id,
    );
    if (
      session.metadata?.["userId"] !== context.userId ||
      session.metadata?.["bookingId"] !== booking.id ||
      session.livemode !== (environment === "live")
    )
      throw new Error("Payment could not be verified");
    const { supabaseAdmin: sb } = await import("@/integrations/supabase/client.server");
    if (session.payment_status === "paid") {
      const { recordMicDropPayment } = await import("./mic-drop-payment.server");
      await recordMicDropPayment(sb, session, environment);
      return { status: "confirmed" };
    }
    if (session.status === "expired") {
      await sb
        .from("block_bookings")
        .update({ status: "payment_failed" })
        .eq("id", booking.id)
        .eq("status", "awaiting_payment");
      return { status: "payment_failed" };
    }
    return { status: booking.status };
  });

export const resumeMicDropPayment = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({ bookingId: z.string().uuid() }).parse(d))
  .handler(async ({ data, context }) => {
    const { data: booking, error } = await context.supabase
      .from("block_bookings")
      .select("id,stripe_session_id,mic_drop_environment,status")
      .eq("id", data.bookingId)
      .eq("user_id", context.userId)
      .not("mic_drop_event_id", "is", null)
      .maybeSingle();
    if (error || !booking || !booking.stripe_session_id || booking.status !== "awaiting_payment")
      throw new Error("This booking has no open checkout");
    const environment = booking.mic_drop_environment;
    if (environment !== "sandbox" && environment !== "live")
      throw new Error("Payment mode unavailable");
    const { createStripeClient } = await import("./stripe.server");
    const session = await createStripeClient(environment).checkout.sessions.retrieve(
      booking.stripe_session_id,
    );
    if (
      session.metadata?.["userId"] !== context.userId ||
      session.metadata?.["bookingId"] !== booking.id ||
      session.livemode !== (environment === "live") ||
      session.status !== "open" ||
      !session.url
    )
      throw new Error("Checkout is closed. Check your payment status before booking again");
    return { url: session.url };
  });

export const getAdminMicDrop = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const admin = await context.supabase.rpc("has_role", {
      _user_id: context.userId,
      _role: "admin",
    });
    if (admin.error || !admin.data) throw new Error("Administrator access required");
    const [events, bookings] = await Promise.all([
      context.supabase
        .from("events")
        .select("id,title,starts_at,status,location,mic_drop_booking_enabled")
        .eq("mic_drop_booking_enabled", true)
        .order("starts_at", { ascending: false })
        .limit(30),
      context.supabase
        .from("block_bookings")
        .select(
          "id,mic_drop_event_id,full_name,mic_drop_song_title,package_id,preferred_date,preferred_time,status,mic_drop_environment",
        )
        .not("mic_drop_event_id", "is", null)
        .order("created_at", { ascending: false })
        .limit(200),
    ]);
    if (events.error || bookings.error) throw new Error("Bookings unavailable");
    return {
      events: events.data ?? [],
      bookings: await withCurrentEventTimes(context.supabase, bookings.data ?? []),
    };
  });
export const saveMicDropSchedule = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) =>
    z
      .object({
        eventId: z.string().uuid().optional(),
        title: z.string().trim().min(1).max(200),
        centralDateTime: z.string(),
        location: z.string().trim().max(300),
      })
      .parse(d),
  )
  .handler(async ({ context, data }) => {
    const admin = await context.supabase.rpc("has_role", {
      _user_id: context.userId,
      _role: "admin",
    });
    if (admin.error || !admin.data) throw new Error("Administrator access required");
    const starts = centralDateTimeToISO(data.centralDateTime);
    if (Date.parse(starts) <= Date.now()) throw new Error("Choose a future event date");
    if (data.eventId) {
      const result = await context.supabase
        .from("events")
        .update({ title: data.title, starts_at: starts, location: data.location })
        .eq("id", data.eventId)
        .eq("mic_drop_booking_enabled", true)
        .eq("status", "scheduled")
        .select("id")
        .single();
      if (result.error) throw new Error("Only a scheduled Mic Drop event can be edited");
      return result.data;
    }
    const result = await context.supabase
      .from("events")
      .insert({
        title: data.title,
        starts_at: starts,
        event_type: "showcase",
        status: "scheduled",
        location: data.location,
        created_by: context.userId,
        mic_drop_booking_enabled: true,
        mic_drop_timezone: "America/Chicago",
      })
      .select("id")
      .single();
    if (result.error) throw new Error("Could not save the event schedule");
    return result.data;
  });
export const completeMicDropBooking = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({ bookingId: z.string().uuid() }).parse(d))
  .handler(async ({ context, data }) => {
    const admin = await context.supabase.rpc("has_role", {
      _user_id: context.userId,
      _role: "admin",
    });
    if (admin.error || !admin.data) throw new Error("Administrator access required");
    const { supabaseAdmin: sb } = await import("@/integrations/supabase/client.server");
    const result = await sb
      .from("block_bookings")
      .update({ status: "delivered" })
      .eq("id", data.bookingId)
      .not("mic_drop_event_id", "is", null)
      .eq("status", "confirmed")
      .select("id")
      .single();
    if (result.error) throw new Error("Only a confirmed booking can be completed");
    return { ok: true };
  });

// Bookings snapshot the event time at purchase; show the event's current time so admin date fixes reach artists.
async function withCurrentEventTimes<T extends { mic_drop_event_id: string | null }>(
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  supabase: any,
  rows: T[],
): Promise<(T & { event_starts_at: string | null })[]> {
  const ids = [...new Set(rows.map((r) => r.mic_drop_event_id).filter((v): v is string => !!v))];
  const times = new Map<string, string>();
  if (ids.length) {
    const { data } = await supabase.from("events").select("id,starts_at").in("id", ids);
    for (const e of (data ?? []) as { id: string; starts_at: string }[]) times.set(e.id, e.starts_at);
  }
  return rows.map((r) => ({ ...r, event_starts_at: (r.mic_drop_event_id && times.get(r.mic_drop_event_id)) || null }));
}
