import { describe, expect, it } from "vitest";
import { cacheArtworkPalette, getCachedArtworkPalette, paletteFromPixels } from "./artwork-palette";

function solid(red: number, green: number, blue: number, alpha = 255) {
  const pixels = new Uint8ClampedArray(16 * 4);
  for (let i = 0; i < pixels.length; i += 4) {
    pixels[i] = red;
    pixels[i + 1] = green;
    pixels[i + 2] = blue;
    pixels[i + 3] = alpha;
  }
  return pixels;
}

describe("artwork palette", () => {
  it("derives a deep red canvas from red artwork", () => {
    expect(paletteFromPixels(solid(190, 20, 28))).toEqual({
      top: "hsl(357 68% 28%)",
      bottom: "hsl(357 31% 12%)",
      glow: "hsl(357 68% 38%)",
    });
  });

  it("derives a blue canvas from blue artwork", () => {
    expect(paletteFromPixels(solid(15, 85, 190))).toEqual({
      top: "hsl(216 68% 28%)",
      bottom: "hsl(216 31% 12%)",
      glow: "hsl(216 68% 38%)",
    });
  });

  it("uses the branded neutral family for grayscale artwork", () => {
    expect(paletteFromPixels(solid(130, 130, 130))?.top).toBe("hsl(210 16% 28%)");
  });

  it("fails closed to the branded fallback for transparent or black artwork", () => {
    expect(paletteFromPixels(solid(180, 30, 30, 0))).toBeNull();
    expect(paletteFromPixels(solid(0, 0, 0))).toBeNull();
  });

  it("reuses a sampled palette by cover key", () => {
    const palette = paletteFromPixels(solid(15, 85, 190));
    if (!palette) throw new Error("Expected a palette");
    cacheArtworkPalette("cover-test", palette);
    expect(getCachedArtworkPalette("cover-test")).toEqual(palette);
  });
});
