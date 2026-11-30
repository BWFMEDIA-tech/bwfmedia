export type BookingIdentity = { id: string; email: string | null; emailConfirmed: boolean };

export function canAccessBooking(
  table: "studio_bookings" | "block_bookings",
  booking: { user_id: string | null; email: string },
  identity: BookingIdentity,
  admin: boolean,
) {
  if (admin || booking.user_id === identity.id) return true;
  // Compatibility for guest studio requests only. Identity must come from Auth,
  // never form fields or editable profile metadata. Existing owners always win.
  return table === "studio_bookings" && booking.user_id === null &&
    identity.emailConfirmed && !!identity.email &&
    identity.email.trim().toLowerCase() === booking.email.trim().toLowerCase();
}

export function studioRequestOwner(identity: BookingIdentity | null, contactEmail: string) {
  return identity?.emailConfirmed && identity.email &&
    identity.email.trim().toLowerCase() === contactEmail.trim().toLowerCase()
    ? identity.id : null;
}