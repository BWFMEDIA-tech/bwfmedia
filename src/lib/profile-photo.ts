/** The one profile-photo standard for every account type. */
export const PROFILE_PHOTO = {
  output: 1024,
  minSide: 500,
  maxBytes: 5 * 1024 * 1024,
  types: ["image/jpeg", "image/png", "image/webp"],
  accept: "image/jpeg,image/png,image/webp",
  maxZoom: 4,
  summary: "Square 1:1 · recommended 1024 × 1024 · minimum 500 × 500 · JPG, PNG or WebP · up to 5 MB",
} as const;

/** Why a chosen file cannot be used, or null when its format and size are accepted. */
export function photoFileProblem(file: { type: string; size: number }): string | null {
  if (!(PROFILE_PHOTO.types as readonly string[]).includes(file.type)) return "Please choose a JPG, PNG or WebP picture.";
  if (file.size > PROFILE_PHOTO.maxBytes) return "Picture must be 5 MB or smaller.";
  return null;
}

/** Why a picture's pixel size cannot be used, or null when it is large enough. */
export function photoSizeProblem(width: number, height: number): string | null {
  if (!(width >= PROFILE_PHOTO.minSide && height >= PROFILE_PHOTO.minSide)) return `Picture must be at least ${PROFILE_PHOTO.minSide} × ${PROFILE_PHOTO.minSide} pixels.`;
  return null;
}

export type PhotoView = { zoom: number; offset: { x: number; y: number } };

/** Keep the picture covering the whole square at any zoom or position. Offsets are in `view` pixels. */
export function clampPhotoView(width: number, height: number, view: number, next: PhotoView): PhotoView {
  const zoom = Math.min(PROFILE_PHOTO.maxZoom, Math.max(1, next.zoom));
  const scale = Math.max(view / width, view / height) * zoom;
  const mx = (width * scale - view) / 2, my = (height * scale - view) / 2;
  return { zoom, offset: { x: Math.max(-mx, Math.min(mx, next.offset.x)), y: Math.max(-my, Math.min(my, next.offset.y)) } };
}

/** Where the picture is drawn inside a `size` square. One scale for both sides, so it is never stretched. */
export function photoDrawRect(width: number, height: number, size: number, view: number, state: PhotoView) {
  const scale = Math.max(size / width, size / height) * state.zoom;
  const w = width * scale, h = height * scale, k = size / view;
  return { x: (size - w) / 2 + state.offset.x * k, y: (size - h) / 2 + state.offset.y * k, w, h };
}

/** Compress the finished square; browsers that cannot write WebP get a JPEG instead of a heavy PNG. */
export async function encodeProfilePhoto(canvas: HTMLCanvasElement): Promise<Blob> {
  const make = (type: string) => new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, type, 0.9));
  let blob = await make("image/webp");
  if (!blob || blob.type !== "image/webp") blob = await make("image/jpeg");
  if (!blob) throw new Error("Couldn't prepare the picture.");
  return blob;
}

export function profilePhotoPath(userId: string, blob: { type: string }) {
  return `${userId}/avatar-${crypto.randomUUID()}.${blob.type === "image/webp" ? "webp" : "jpg"}`;
}
