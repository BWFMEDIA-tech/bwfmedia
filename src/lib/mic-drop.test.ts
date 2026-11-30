import { describe, expect, it } from "vitest";
import {
  centralDateTimeToISO,
  micDropPackage,
  validMicDropPayment,
  micDropStatus,
} from "./mic-drop";
describe("Mic Drop booking rules", () => {
  it("$150 package costs exactly 15000 cents", () =>
    expect(micDropPackage("mic_drop_150").amountCents).toBe(15000));
  it("$300 package costs exactly 30000 cents", () =>
    expect(micDropPackage("mic_drop_300").amountCents).toBe(30000));
  it("rejects unsupported packages", () => expect(() => micDropPackage("free")).toThrow());
  it("Central Time uses winter CST", () =>
    expect(centralDateTimeToISO("2026-12-09T18:00")).toBe("2026-12-10T00:00:00.000Z"));
  it("Central Time uses summer CDT", () =>
    expect(centralDateTimeToISO("2027-07-09T18:00")).toBe("2027-07-09T23:00:00.000Z"));
  it("rejects nonexistent daylight-saving times", () =>
    expect(() => centralDateTimeToISO("2027-03-14T02:30")).toThrow());
  const booking = {
    id: "b",
    user_id: "artist",
    package_id: "mic_drop_150",
    amount_cents: 15000,
    stripe_session_id: "cs_test_a",
    mic_drop_environment: "sandbox",
  };
  const session = {
    id: "cs_test_a",
    payment_status: "paid",
    livemode: false,
    amount_total: 15000,
    currency: "usd",
    metadata: { kind: "mic_drop", bookingId: "b", userId: "artist", packageId: "mic_drop_150" },
  };
  it("confirms a fully matching paid session", () =>
    expect(validMicDropPayment(session, booking)).toBe(true));
  it("never confirms unpaid checkout", () =>
    expect(validMicDropPayment({ ...session, payment_status: "unpaid" }, booking)).toBe(false));
  it("never mixes test and live payments", () =>
    expect(validMicDropPayment({ ...session, livemode: true }, booking)).toBe(false));
  it("rejects another artist payment", () =>
    expect(
      validMicDropPayment(
        { ...session, metadata: { ...session.metadata, userId: "other" } },
        booking,
      ),
    ).toBe(false));
  it("rejects a mismatched amount", () =>
    expect(validMicDropPayment({ ...session, amount_total: 30000 }, booking)).toBe(false));
  it("rejects a different checkout session", () =>
    expect(validMicDropPayment({ ...session, id: "other-session" }, booking)).toBe(false));
  it("confirmed and completed states require persisted booking status", () => {
    expect(micDropStatus("awaiting_payment")).toBe("Pending Payment");
    expect(micDropStatus("confirmed")).toBe("Confirmed");
    expect(micDropStatus("delivered")).toBe("Event Completed");
  });
});
