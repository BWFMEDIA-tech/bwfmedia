export interface ArtworkPalette {
  top: string;
  bottom: string;
  glow: string;
}

const paletteCache = new Map<string, ArtworkPalette>();
const MAX_CACHE_ENTRIES = 50;

/** Return a previously sampled cover without touching browser APIs during render. */
export function getCachedArtworkPalette(key: string): ArtworkPalette | null {
  return paletteCache.get(key) ?? null;
}

/**
 * Choose the dominant visible color family, then clamp it to a deep canvas so
 * existing light foreground text remains readable. Fully transparent or nearly
 * black images return null and use Tunevio's branded fallback.
 */
export function paletteFromPixels(pixels: Uint8ClampedArray): ArtworkPalette | null {
  const bins = new Map<string, { count: number; r: number; g: number; b: number; saturation: number }>();

  for (let i = 0; i + 3 < pixels.length; i += 4) {
    const alpha = pixels[i + 3] ?? 0;
    const r = pixels[i] ?? 0;
    const g = pixels[i + 1] ?? 0;
    const b = pixels[i + 2] ?? 0;
    if (alpha < 128 || Math.max(r, g, b) < 18) continue;

    const max = Math.max(r, g, b);
    const min = Math.min(r, g, b);
    const saturation = max === 0 ? 0 : (max - min) / max;
    const key = `${r >> 4}:${g >> 4}:${b >> 4}`;
    const bin = bins.get(key) ?? { count: 0, r: 0, g: 0, b: 0, saturation: 0 };
    bin.count += 1;
    bin.r += r;
    bin.g += g;
    bin.b += b;
    bin.saturation += saturation;
    bins.set(key, bin);
  }

  const dominant = [...bins.values()].sort((a, b) => {
    const scoreA = a.count * (0.6 + a.saturation / a.count);
    const scoreB = b.count * (0.6 + b.saturation / b.count);
    return scoreB - scoreA;
  })[0];
  if (!dominant) return null;

  const rgb = {
    r: Math.round(dominant.r / dominant.count),
    g: Math.round(dominant.g / dominant.count),
    b: Math.round(dominant.b / dominant.count),
  };
  const [hue, sourceSaturation] = rgbToHsl(rgb.r, rgb.g, rgb.b);
  const colorful = sourceSaturation >= 0.12;
  const resolvedHue = colorful ? hue : 210;
  const saturation = colorful
    ? Math.round(Math.min(68, Math.max(32, sourceSaturation * 100)))
    : 16;

  return {
    top: `hsl(${resolvedHue} ${saturation}% 28%)`,
    bottom: `hsl(${resolvedHue} ${Math.max(10, Math.round(saturation * 0.45))}% 12%)`,
    glow: `hsl(${resolvedHue} ${saturation}% 38%)`,
  };
}

/** Sample the already-authorized, displayed image; private cover URLs never leave the app. */
export function extractArtworkPalette(image: HTMLImageElement): ArtworkPalette | null {
  if (!image.naturalWidth || !image.naturalHeight) return null;
  try {
    const canvas = document.createElement("canvas");
    canvas.width = 32;
    canvas.height = 32;
    const context = canvas.getContext("2d", { willReadFrequently: true });
    if (!context) return null;
    context.drawImage(image, 0, 0, canvas.width, canvas.height);
    return paletteFromPixels(context.getImageData(0, 0, canvas.width, canvas.height).data);
  } catch {
    // Cross-origin or decoding restrictions must never block artwork or playback.
    return null;
  }
}

export function cacheArtworkPalette(key: string, palette: ArtworkPalette): void {
  paletteCache.delete(key);
  paletteCache.set(key, palette);
  while (paletteCache.size > MAX_CACHE_ENTRIES) {
    const oldest = paletteCache.keys().next().value;
    if (typeof oldest !== "string") break;
    paletteCache.delete(oldest);
  }
}

function rgbToHsl(r: number, g: number, b: number): [number, number] {
  const red = r / 255;
  const green = g / 255;
  const blue = b / 255;
  const max = Math.max(red, green, blue);
  const min = Math.min(red, green, blue);
  const delta = max - min;
  if (delta === 0) return [0, 0];

  let hue: number;
  if (max === red) hue = 60 * (((green - blue) / delta) % 6);
  else if (max === green) hue = 60 * ((blue - red) / delta + 2);
  else hue = 60 * ((red - green) / delta + 4);
  if (hue < 0) hue += 360;

  const lightness = (max + min) / 2;
  return [Math.round(hue), delta / (1 - Math.abs(2 * lightness - 1))];
}
