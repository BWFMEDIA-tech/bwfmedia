import { describe, expect, it } from "vitest";
import { pwywProductForTrack, pwywTypeForCount } from "./pwyw-profile";

describe("profile pay what you want", () => {
  it("suggests single, EP, album by song count", () => {
    expect(pwywTypeForCount(1)).toBe("single");
    expect(pwywTypeForCount(4)).toBe("ep");
    expect(pwywTypeForCount(10)).toBe("album");
  });
  it("prefers the single over an album containing the song", () => {
    const products = [{ id: "a", product_type: "album", tracks: [{ id: "t1" }, { id: "t2" }] }, { id: "s", product_type: "single", tracks: [{ id: "t1" }] }];
    expect(pwywProductForTrack(products, "t1")?.id).toBe("s");
    expect(pwywProductForTrack(products, "t2")?.id).toBe("a");
    expect(pwywProductForTrack(products, "t3")).toBeUndefined();
  });
});
