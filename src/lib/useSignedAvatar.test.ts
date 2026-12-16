import { describe, expect, it, vi } from "vitest";
vi.mock("@/lib/signed-avatar.functions", () => ({ signAvatarUrls: vi.fn(), signQueuedArtworkUrls: vi.fn() }));
import { imageIdentity, linkForCurrentImage } from "./useSignedAvatar";

const a = "https://x.supabase.co/storage/v1/object/public/avatars/u1/avatar.jpg?v=1";
const b = "https://x.supabase.co/storage/v1/object/public/avatars/u2/avatar.jpg?v=1";

describe("pictures belong to the current view", () => {
  it("drops the previous picture as soon as another one is requested", () => {
    const held = { identity: imageIdentity(a), url: "signed-a" };
    expect(linkForCurrentImage(held, imageIdentity(b), undefined)).toBeUndefined();
    expect(linkForCurrentImage(held, imageIdentity(b), "ready-b")).toBe("ready-b");
  });
  it("drops the previous picture when the new view has none", () => {
    expect(linkForCurrentImage({ identity: imageIdentity(a), url: "signed-a" }, imageIdentity(null), undefined)).toBeUndefined();
  });
  it("keeps the same picture while a larger copy is prepared", () => {
    expect(linkForCurrentImage({ identity: imageIdentity(a), url: "small-a" }, imageIdentity(a), undefined)).toBe("small-a");
  });
  it("treats a replaced photo as a different picture", () => {
    expect(imageIdentity(a)).not.toBe(imageIdentity(a.replace("v=1", "v=2")));
  });
});
