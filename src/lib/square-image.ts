/** Return the centered source rectangle used to fill a 1:1 canvas. */
export function squareCropRect(w: number, h: number) {
  if (!Number.isFinite(w) || !Number.isFinite(h) || w <= 0 || h <= 0) {
    throw new Error("That image has invalid dimensions. Choose a JPG, PNG, or WebP image.");
  }
  const size = Math.min(w, h);
  return { sx: Math.round((w - size) / 2), sy: Math.round((h - size) / 2), size };
}

/** Center-crop an image file to a 1:1 square JPEG (max 3000px by default). */
export async function cropImageToSquare(file: File, maxSize = 3000): Promise<File> {
  let bitmap: ImageBitmap | undefined;
  try {
    bitmap = await createImageBitmap(file);
    const { width: w, height: h } = bitmap;
    if (w === h && w <= maxSize) return file;
    const { sx, sy, size } = squareCropRect(w, h);
    const out = Math.min(size, maxSize);
    const canvas = document.createElement("canvas");
    canvas.width = out;
    canvas.height = out;
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("This browser could not crop the artwork. Try a different browser.");
    ctx.drawImage(bitmap, sx, sy, size, size, 0, 0, out, out);
    const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/jpeg", 0.92));
    if (!blob) throw new Error("The cropped artwork could not be created. Try a JPG or PNG image.");
    return new File([blob], `${file.name.replace(/\.[^.]+$/, "")}.jpg`, { type: "image/jpeg" });
  } catch (error) {
    if (error instanceof Error && !/createImageBitmap|decode|source image|invalid image/i.test(error.message)) throw error;
    throw new Error("That image could not be read. Choose a valid JPG, PNG, or WebP image.");
  } finally {
    bitmap?.close();
  }
}
