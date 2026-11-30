import { describe, expect, it, vi } from "vitest";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/integrations/supabase/types";

const header = vi.hoisted(() => vi.fn());
vi.mock("@tanstack/react-start/server", () => ({ getRequestHeader: header }));
import { verifiedBookingIdentity } from "./booking-access.server";

function client(user: object | null, error: object | null = null) {
  const getUser = vi.fn(async () => ({ data: { user }, error }));
  return { getUser, db: { auth: { getUser } } as unknown as SupabaseClient<Database> };
}
describe("Verified studio recovery identity", () => {
  it("requires an authenticated bearer and verified Auth email", async () => {
    header.mockReturnValue("Bearer test-token");
    const f = client({ id: "owner", email: "buyer@example.com", email_confirmed_at: "2026-11-01T00:00:00Z" });
    expect(await verifiedBookingIdentity(f.db, "owner")).toEqual({ id: "owner", email: "buyer@example.com", emailConfirmed: true });
    expect(f.getUser).toHaveBeenCalledWith("test-token");
  });
  it("does not infer confirmation from editable user metadata", async () => {
    header.mockReturnValue("Bearer test-token");
    const f = client({ id: "owner", email: "buyer@example.com", email_confirmed_at: null, user_metadata: { email_verified: true } });
    expect((await verifiedBookingIdentity(f.db, "owner")).emailConfirmed).toBe(false);
  });
  it("denies a mismatched or revoked identity", async () => {
    header.mockReturnValue("Bearer test-token");
    await expect(verifiedBookingIdentity(client({ id: "other" }).db, "owner")).rejects.toThrow("Booking is unavailable");
    await expect(verifiedBookingIdentity(client(null, { message: "revoked" }).db, "owner")).rejects.toThrow("Booking is unavailable");
  });
  it("rejects anonymous recovery before reading identity", async () => {
    header.mockReturnValue(undefined);
    const f = client(null);
    await expect(verifiedBookingIdentity(f.db, "owner")).rejects.toThrow("Please sign in");
    expect(f.getUser).not.toHaveBeenCalled();
  });
});