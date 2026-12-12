import { describe, expect, it } from "vitest";
import { clampPhotoView, photoDrawRect, photoFileProblem, photoSizeProblem, PROFILE_PHOTO } from "./profile-photo";

const MB = 1024 * 1024;
describe("profile photo standard", () => {
  it("saves a 1024 × 1024 square", () => { expect(PROFILE_PHOTO.output).toBe(1024); });
  it("accepts JPG, PNG and WebP only", () => {
    for (const type of ["image/jpeg", "image/png", "image/webp"]) expect(photoFileProblem({ type, size: MB })).toBeNull();
    for (const type of ["image/gif", "image/heic", "image/svg+xml", "application/pdf"]) expect(photoFileProblem({ type, size: MB })).not.toBeNull();
  });
  it("accepts files up to 5 MB and rejects larger ones", () => {
    expect(photoFileProblem({ type: "image/jpeg", size: 5 * MB })).toBeNull();
    expect(photoFileProblem({ type: "image/jpeg", size: 5 * MB + 1 })).not.toBeNull();
  });
  it("requires at least 500 × 500 pixels", () => {
    expect(photoSizeProblem(500, 500)).toBeNull();
    expect(photoSizeProblem(4000, 3000)).toBeNull();
    expect(photoSizeProblem(499, 2000)).not.toBeNull();
    expect(photoSizeProblem(2000, 499)).not.toBeNull();
  });
  it("center-crops without stretching", () => {
    const rect = photoDrawRect(4000, 2000, 1024, 280, { zoom: 1, offset: { x: 0, y: 0 } });
    expect(rect.w / rect.h).toBeCloseTo(2);
    expect(rect.h).toBeCloseTo(1024);
    expect(rect.x).toBeCloseTo(-512);
    expect(rect.y).toBeCloseTo(0);
  });
  it("never leaves empty space when the picture is moved or zoomed out", () => {
    const view = clampPhotoView(4000, 2000, 280, { zoom: 0.2, offset: { x: 9999, y: -9999 } });
    expect(view.zoom).toBe(1);
    const rect = photoDrawRect(4000, 2000, 1024, 280, view);
    expect(rect.x).toBeLessThanOrEqual(0.001);
    expect(rect.y).toBeLessThanOrEqual(0.001);
    expect(rect.x + rect.w).toBeGreaterThanOrEqual(1023.999);
    expect(rect.y + rect.h).toBeGreaterThanOrEqual(1023.999);
  });
});
