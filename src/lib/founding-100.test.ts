import { describe, expect, it } from "vitest";
import { buildFoundingSlots, formatFoundingNumber, foundingRemaining, shouldInviteToFounding, FOUNDING_TOTAL, type FoundingMember } from "./founding-100";

const member = (number: number): FoundingMember => ({ number, artistId: `a${number}`, publicId: `p${number}`, name: `Artist ${number}`, avatarUrl: null, genre: null });

describe("Founding 100", () => {
  it("formats numbers as 001/100 through 100/100", () => {
    expect(formatFoundingNumber(1)).toBe("001/100");
    expect(formatFoundingNumber(68)).toBe("068/100");
    expect(formatFoundingNumber(100)).toBe("100/100");
  });

  it("never has more than 100 positions", () => {
    expect(FOUNDING_TOTAL).toBe(100);
    expect(buildFoundingSlots({ members: [member(1)], retired: [] })).toHaveLength(100);
  });

  it("keeps a revoked number retired instead of reopening it", () => {
    const list = { members: [member(1), member(3)], retired: [2] };
    expect(foundingRemaining(list)).toBe(97);
    const slots = buildFoundingSlots(list);
    expect(slots[1]).toEqual({ number: 2, state: "retired" });
    expect(slots[3]).toEqual({ number: 4, state: "open" });
    expect(slots[0]?.state).toBe("member");
  });

  it("invites only artists without an application while numbers remain", () => {
    const base = { isArtist: true, hasApplication: false, remaining: 5, dismissed: false };
    expect(shouldInviteToFounding(base)).toBe(true);
    expect(shouldInviteToFounding({ ...base, isArtist: false })).toBe(false);
    expect(shouldInviteToFounding({ ...base, hasApplication: true })).toBe(false);
    expect(shouldInviteToFounding({ ...base, remaining: 0 })).toBe(false);
    expect(shouldInviteToFounding({ ...base, dismissed: true })).toBe(false);
  });
});
