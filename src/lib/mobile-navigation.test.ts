import { describe, expect, it } from "vitest";
import { showSignedInMobileNavigation } from "./mobile-navigation";
import type { User } from "@supabase/supabase-js";

const user: User = { id: "signed-in-user", app_metadata: {}, user_metadata: {}, aud: "authenticated", created_at: "2026-12-10T00:00:00Z" };

describe("sign-in-only mobile navigation", () => {
  it("hides the menu for logged-out visitors", () => {
    expect(showSignedInMobileNavigation({ loading: false, user: null })).toBe(false);
  });
  it("hides the menu while sign-in is loading", () => {
    expect(showSignedInMobileNavigation({ loading: true, user })).toBe(false);
  });
  it("shows the menu after the user is logged in", () => {
    expect(showSignedInMobileNavigation({ loading: false, user })).toBe(true);
  });
});