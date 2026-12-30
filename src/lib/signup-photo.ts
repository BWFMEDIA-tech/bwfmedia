/** Existing accounts keep access; the completion requirement starts with this release. */
export const SIGNUP_PHOTO_REQUIRED_FROM = "2026-12-30T09:44:15Z";

export function requiresSignupPhoto(createdAt: string | null | undefined, avatar: string | null | undefined): boolean {
  if (avatar?.trim() || !createdAt) return false;
  const created = Date.parse(createdAt);
  return Number.isFinite(created) && created >= Date.parse(SIGNUP_PHOTO_REQUIRED_FROM);
}

export function signupPhotoProblem(photo: Blob | null): string | null {
  return photo && photo.size > 0 ? null : "Add and save a profile picture to continue.";
}