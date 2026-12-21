/** Founding 100 program: shared rules and wording. Numbers come only from the database. */
export const FOUNDING_TOTAL = 100;
/** Everyone who can hold a Founding 100 number. Mirrors the member_type check in the database. */
export const FOUNDING_MEMBER_TYPES = ["artist", "listener", "dj", "host", "label"] as const;
export type FoundingMemberType = (typeof FOUNDING_MEMBER_TYPES)[number];
export const FOUNDING_TYPE_LABEL: Record<FoundingMemberType, string> = {
  artist: "Artist", listener: "Listener", dj: "DJ", host: "Host", label: "Label",
};
export function isFoundingMemberType(value: unknown): value is FoundingMemberType {
  return typeof value === "string" && (FOUNDING_MEMBER_TYPES as readonly string[]).includes(value);
}
export function foundingTooltip(type: FoundingMemberType): string {
  return `Official Tunevio Founding 100 ${FOUNDING_TYPE_LABEL[type]} – One of the first 100 members to join the Tunevio movement.`;
}
/** The type offered first on the application, from the roles the account already has. */
export function defaultFoundingType(roles: readonly string[]): FoundingMemberType {
  if (roles.includes("artist")) return "artist";
  if (roles.includes("host")) return "host";
  return "listener";
}
/** Artist and host applications need that role on the account; the database enforces the same rule. */
export function foundingTypeAllowed(type: FoundingMemberType, roles: readonly string[]): boolean {
  if (type === "artist") return roles.includes("artist");
  if (type === "host") return roles.includes("host");
  return true;
}
export const FOUNDING_STATUSES = ["pending", "approved", "rejected", "revoked"] as const;
export type FoundingStatus = (typeof FOUNDING_STATUSES)[number];

export type FoundingMember = {
  number: number;
  artistId: string;
  publicId: string;
  name: string;
  avatarUrl: string | null;
  genre: string | null;
  memberType: FoundingMemberType;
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

/** Any signed-in member with no application sees the invitation, and only while numbers remain. */
export function shouldInviteToFounding(input: {
  signedIn: boolean; hasApplication: boolean; remaining: number; dismissed: boolean;
}): boolean {
  return input.signedIn && !input.hasApplication && input.remaining > 0 && !input.dismissed;
}
