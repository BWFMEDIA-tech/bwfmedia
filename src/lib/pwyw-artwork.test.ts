import { describe, expect, it } from "vitest";
import { artworkAfterSelection, resolveProductArtwork, selectedArtwork } from "./pwyw-artwork";

describe("existing product cover reuse", () => {
  const catalog = [{ id: "song", cover_url: "owner/album-cover.jpg" }, { id: "second", cover_url: "owner/album-cover.jpg" }, { id: "other", cover_url: "owner/other.jpg" }];
  it("uses the selected album cover without a new upload", () => {
    expect(resolveProductArtwork(null, selectedArtwork(["song", "second"], catalog))).toBe("owner/album-cover.jpg");
    expect(selectedArtwork(["song", "second"], catalog)).toEqual(["owner/album-cover.jpg"]);
  });
  it("allows choosing another selected song cover", () => {
    expect(resolveProductArtwork("owner/other.jpg", selectedArtwork(["song", "other"], catalog))).toBe("owner/other.jpg");
  });
  it("falls back to the next selected cover when its previous song is removed", () => {
    const value = artworkAfterSelection("owner/album-cover.jpg", selectedArtwork(["song"], catalog), selectedArtwork(["other"], catalog));
    expect(resolveProductArtwork(value, selectedArtwork(["other"], catalog))).toBe("owner/other.jpg");
  });
  it("preserves custom artwork when song selections change", () => {
    expect(artworkAfterSelection("owner/pwyw-covers/custom.jpg", selectedArtwork(["song"], catalog), [])).toBe("owner/pwyw-covers/custom.jpg");
  });
  it("has no cover when no artwork exists", () => {
    expect(resolveProductArtwork(null, selectedArtwork(["missing"], catalog))).toBeNull();
  });
});