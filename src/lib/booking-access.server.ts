import { getRequestHeader } from "@tanstack/react-start/server";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/integrations/supabase/types";
import type { BookingIdentity } from "./booking-access";

export async function verifiedBookingIdentity(client: SupabaseClient<Database>, expectedUserId: string): Promise<BookingIdentity> {
  const header = getRequestHeader("authorization") ?? "";
  const token = header.startsWith("Bearer ") ? header.slice(7) : "";
  if (!token) throw new Error("Please sign in to access your booking");
  const { data, error } = await client.auth.getUser(token);
  if (error || !data.user || data.user.id !== expectedUserId) throw new Error("Booking is unavailable");
  return { id: data.user.id, email: data.user.email ?? null, emailConfirmed: !!data.user.email_confirmed_at };
}