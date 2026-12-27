import { useSyncExternalStore } from "react";
import type { StageParticipant } from "./useStageState";

type Presence = { streamId: string; ids: ReadonlySet<string> };
const sources = new Map<symbol, Presence>();
const listeners = new Set<() => void>();
let snapshot: readonly Presence[] = [];
const empty: readonly Presence[] = [];
export function setStagePromoPresence(source: symbol, value: Presence | null) {
  if (value) sources.set(source, value); else sources.delete(source);
  snapshot = [...sources.values()];
  listeners.forEach((listener) => listener());
}
function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => { listeners.delete(listener); };
}
export function useStagePromoPresence(streamId: string) {
  const current = useSyncExternalStore(subscribe, () => snapshot, () => empty);
  return new Set(current.filter((entry) => entry.streamId === streamId).flatMap((entry) => [...entry.ids]));
}

/** Only connected, approved stage identities; audience and global offline mods stay private. */
export function stagePromoGroups(participants: readonly StageParticipant[], connected: ReadonlySet<string>, moderatorIds: ReadonlySet<string>, primaryHostId?: string | null) {
  const seen = new Set<string>();
  const online = participants.filter((person) => {
    if (!connected.has(person.user_id) || seen.has(person.user_id)) return false;
    if (person.stage_role === "listener" || person.stage_role === "green_room") return false;
    seen.add(person.user_id);
    return true;
  });
  const hosts = online.filter((person) => person.user_id === primaryHostId || person.stage_role === "host" || person.stage_role === "co_host")
    .sort((a, b) => Number(b.user_id === primaryHostId) - Number(a.user_id === primaryHostId));
  const hostIds = new Set(hosts.map((person) => person.user_id));
  const moderators = online.filter((person) => !hostIds.has(person.user_id) && moderatorIds.has(person.user_id));
  const guests = online.filter((person) => !hostIds.has(person.user_id) && !moderatorIds.has(person.user_id));
  return { hosts, moderators, guests };
}