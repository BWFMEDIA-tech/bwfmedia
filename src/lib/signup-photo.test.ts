import { describe, expect, it } from "vitest";
import { requiresSignupPhoto, signupPhotoProblem } from "./signup-photo";

describe("mandatory new signup photos", () => {
  it.each(["listener", "artist", "host", "dj", "label"])("requires a photo for new %s accounts", () => {
    expect(requiresSignupPhoto("2026-12-30T09:45:00Z", "")).toBe(true);
    expect(requiresSignupPhoto("2026-12-30T09:45:00Z", "r2://avatars/user/photo.webp")).toBe(false);
  });
  it("preserves existing members without a photo", () => {
    expect(requiresSignupPhoto("2026-12-30T09:44:14Z", null)).toBe(false);
  });
  it("requires a saved nonempty photo before email signup", () => {
    expect(signupPhotoProblem(null)).not.toBeNull();
    expect(signupPhotoProblem(new Blob([]))).not.toBeNull();
    expect(signupPhotoProblem(new Blob(["photo"], { type: "image/webp" }))).toBeNull();
  });
});