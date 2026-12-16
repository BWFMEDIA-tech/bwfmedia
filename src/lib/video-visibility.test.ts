import { describe, expect, it } from "vitest";
import { isPublicVideo, onlyPublicVideos } from "./video-visibility";

describe("public video rule", () => {
  it("is public only when published and approved", () => {
    expect(isPublicVideo({ is_published: true, review_status: "approved" })).toBe(true);
  });
  it.each([
    [true, "pending_review"], [true, "needs_revision"], [true, "rejected"], [true, "removed"], [false, "approved"], [null, null],
  ])("hides published=%s status=%s", (is_published, review_status) => {
    expect(isPublicVideo({ is_published, review_status })).toBe(false);
  });
  it("applies both filters to list queries", () => {
    const filters: [string, unknown][] = [];
    const query = { eq(column: string, value: unknown) { filters.push([column, value]); return query; } };
    onlyPublicVideos(query);
    expect(filters).toEqual([["is_published", true], ["review_status", "approved"]]);
  });
});
