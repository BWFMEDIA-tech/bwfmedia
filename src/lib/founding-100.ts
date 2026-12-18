/** Founding 100 Artist program: shared rules and wording. Numbers come only from the database. */
export const FOUNDING_TOTAL = 100;
export const FOUNDING_TOOLTIP =
  "Official Tunevio Founding 100 Artist – One of the first 100 artists to join the Tunevio movement.";
export const FOUNDING_STATUSES = ["pending", "approved", "rejected", "revoked"] as const;
export type FoundingStatus = (typeof FOUNDING_STATUSES)[number];

export type FoundingMember = {
  number: number;
  artistId: string;
  publicId: string;
  name: string;
  avatarUrl: string | null;
  genre: string | null;
};
/** A number that was issued and is no longer held; it is never given out again. */
export type FoundingList = { members: FoundingMember[]; retired: number[] };
export type FoundingSlot =
  | { number: number; state: "member"; member: FoundingMember }
  | { number: number; state: "retired" | "open" };

/** 7 -> "007/100" */
export function formatFoundingNumber(n: number): string {
  return `${String(n).padStart(3, "0")}/${FOUNDING_TOTAL}`;
}

/** Numbers still available to issue. Retired numbers stay used. */
export function foundingRemaining(list: FoundingList): number {
  const used = new Set([...list.members.map((m) => m.number), ...list.retired]);
  return Math.max(0, FOUNDING_TOTAL - used.size);
}

export function buildFoundingSlots(list: FoundingList): FoundingSlot[] {
  const members = new Map(list.members.map((m) => [m.number, m]));
  const retired = new Set(list.retired);
  return Array.from({ length: FOUNDING_TOTAL }, (_, i): FoundingSlot => {
    const number = i + 1;
    const member = members.get(number);
    if (member) return { number, state: "member", member };
    return { number, state: retired.has(number) ? "retired" : "open" };
  });
}

/** The invitation shows once per account on this device after it is dismissed. */
export function foundingInviteKey(userId: string): string {
  return `tunevio:founding-100-invite:${userId}`;
}

/** Only artists with no application see the invitation, and only while numbers remain. */
export function shouldInviteToFounding(input: {
  isArtist: boolean; hasApplication: boolean; remaining: number; dismissed: boolean;
}): boolean {
  return input.isArtist && !input.hasApplication && input.remaining > 0 && !input.dismissed;
}
