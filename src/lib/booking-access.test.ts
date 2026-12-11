import { describe, expect, it } from "vitest";
import { canAccessBooking, studioRequestOwner } from "./booking-access";

const identity = { id: "customer", email: "Buyer@example.com", emailConfirmed: true };
const guest = { user_id: null, email: "buyer@example.com" };
describe("Studio booking verified identity recovery", () => {
  it("allows a verified matching account to recover an unowned studio request", () => {
    expect(canAccessBooking("studio_bookings", guest, identity, false)).toBe(true);
  });
  it("denies a different verified email", () => {
    expect(canAccessBooking("studio_bookings", guest, { ...identity, email: "other@example.com" }, false)).toBe(false);
  });
  it("denies unverified email recovery", () => {
    expect(canAccessBooking("studio_bookings", guest, { ...identity, emailConfirmed: false }, false)).toBe(false);
  });
  it("never takes another account's booking even with a matching email", () => {
    expect(canAccessBooking("studio_bookings", { ...guest, user_id: "another-owner" }, identity, false)).toBe(false);
  });
  it("preserves direct owner access", () => {
    expect(canAccessBooking("studio_bookings", { ...guest, user_id: identity.id }, { ...identity, email: null }, false)).toBe(true);
  });
  it("does not enable unowned Block booking recovery", () => {
    expect(canAccessBooking("block_bookings", guest, identity, false)).toBe(false);
  });
  it("preserves administrative access", () => {
    expect(canAccessBooking("studio_bookings", { ...guest, user_id: "other" }, identity, true)).toBe(true);
  });
  it("only attaches new requests to a verified matching identity", () => {
    expect(studioRequestOwner(identity, " buyer@example.com ")).toBe("customer");
    expect(studioRequestOwner(null, guest.email)).toBeNull();
    expect(studioRequestOwner({ ...identity, emailConfirmed: false }, guest.email)).toBeNull();
    expect(studioRequestOwner(identity, "other@example.com")).toBeNull();
  });
});