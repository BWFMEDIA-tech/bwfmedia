import { describe, expect, it } from "vitest";
import { buildFoundingSlots, formatFoundingNumber, foundingRemaining, shouldInviteToFounding, defaultFoundingType, foundingTooltip, foundingTypeAllowed, FOUNDING_MEMBER_TYPES, FOUNDING_TOTAL, type FoundingMember } from "./founding-100";

const member = (number: number): FoundingMember => ({ number, artistId: `a${number}`, publicId: `p${number}`, name: `Artist ${number}`, avatarUrl: null, genre: null, memberType: "artist" });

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

  it("is open to artists, listeners, DJs, hosts and labels", () => {
    expect([...FOUNDING_MEMBER_TYPES].sort()).toEqual(["artist", "dj", "host", "label", "listener"]);
    expect(foundingTooltip("dj")).toBe("Official Tunevio Founding 100 DJ – One of the first 100 members to join the Tunevio movement.");
  });

  it("lets a listener apply without an artist profile but not claim to be an artist or host", () => {
    const listener = ["member", "listener"];
    expect(defaultFoundingType(listener)).toBe("listener");
    expect(foundingTypeAllowed("listener", listener)).toBe(true);
    expect(foundingTypeAllowed("dj", listener)).toBe(true);
    expect(foundingTypeAllowed("label", listener)).toBe(true);
    expect(foundingTypeAllowed("artist", listener)).toBe(false);
    expect(foundingTypeAllowed("host", listener)).toBe(false);
    expect(foundingTypeAllowed("host", ["host"])).toBe(true);
    expect(defaultFoundingType(["artist", "host"])).toBe("artist");
  });

  it("invites any signed-in member without an application while numbers remain", () => {
    const base = { signedIn: true, hasApplication: false, remaining: 5, dismissed: false };
    expect(shouldInviteToFounding(base)).toBe(true);
    expect(shouldInviteToFounding({ ...base, signedIn: false })).toBe(false);
    expect(shouldInviteToFounding({ ...base, hasApplication: true })).toBe(false);
    expect(shouldInviteToFounding({ ...base, remaining: 0 })).toBe(false);
    expect(shouldInviteToFounding({ ...base, dismissed: true })).toBe(false);
  });
});
