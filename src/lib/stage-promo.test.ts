import { describe, expect, it } from "vitest";
import { stagePromoGroups } from "./stage-promo";
import type { StageParticipant } from "./useStageState";
function person(user_id: string, stage_role: StageParticipant["stage_role"]): StageParticipant {
  return { id: user_id, user_id, stage_role, stream_id: "room", joined_at: "2026-12-26T18:00:00Z" };
}
describe("stage promo selection", () => {
  it("includes only currently connected stage people, not offline members", () => {
    const result = stagePromoGroups([person("host", "host"), person("offline", "speaker")], new Set(["host"]), new Set());
    expect(result.hosts.map((p) => p.user_id)).toEqual(["host"]);
    expect(result.guests).toEqual([]);
  });
  it("never includes audience or green room even when connected moderators", () => {
    const result = stagePromoGroups([person("audience", "listener"), person("waiting", "green_room")], new Set(["audience", "waiting"]), new Set(["audience", "waiting"]));
    expect(result).toEqual({ hosts: [], moderators: [], guests: [] });
  });
  it("separates hosts, moderators and guests without duplicating photos", () => {
    const result = stagePromoGroups([person("cohost", "co_host"), person("owner", "host"), person("mod", "speaker"), person("guest", "speaker"), person("guest", "speaker")], new Set(["cohost", "owner", "mod", "guest"]), new Set(["mod", "owner"]), "owner");
    expect(result.hosts.map((p) => p.user_id)).toEqual(["owner", "cohost"]);
    expect(result.moderators.map((p) => p.user_id)).toEqual(["mod"]);
    expect(result.guests.map((p) => p.user_id)).toEqual(["guest"]);
  });
  it("keeps all 20 connected guests in the image", () => {
    const people = Array.from({ length: 20 }, (_, i) => person(`guest-${i}`, "speaker"));
    expect(stagePromoGroups(people, new Set(people.map((p) => p.user_id)), new Set()).guests).toHaveLength(20);
  });
});