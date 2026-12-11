import { describe, it, expect } from "vitest";
import { sameArtistQueue } from "@/components/tunevio/cards";
describe("sameArtistQueue", () => {
  it("keeps only the clicked artist's songs", () => {
    const q = [{ id: "1", artistUserId: "a" }, { id: "2", artistUserId: "b" }, { id: "3", artistUserId: "a" }];
    expect(sameArtistQueue(q[0]!, q).map((t) => t.id)).toEqual(["1", "3"]);
  });
});
