/**
 * Speaking rights are never carried by the room pass. After joining, the app
 * asks the server to grant them from the person's current stage standing, so a
 * pass kept from before a removal is only ever a listener's pass.
 */
export type StagePublishingAnswer = { canPublish: boolean; applied: boolean };
export type StagePublishingRequest = (roomName: string) => Promise<StagePublishingAnswer>;
type RoomLike = { name: string; localParticipant: { identity: string; permissions?: { canPublish?: boolean } | undefined } };

const pending = new WeakSet<object>();
const inFlight = new WeakMap<object, Promise<boolean>>();
const wait = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

/** Guests and preview viewers are listener-only and never ask. */
export function mayRequestStagePublishing(identity: string | undefined): boolean {
  return !!identity && !identity.startsWith("guest_") && !identity.startsWith("preview_");
}

/** True while the first answer after a join is still on its way; screens stay quiet instead of reporting "no permission". */
export function isStagePublishingPending(room: object | null | undefined): boolean {
  return !!room && pending.has(room);
}

export function markStagePublishingPending(room: object): void {
  pending.add(room);
}

/** One request per room at a time. Resolves true once the room reports speaking rights. */
export function requestStagePublishing(
  room: RoomLike,
  request: StagePublishingRequest,
  options: { attempts?: number; retryMs?: number; settleMs?: number } = {},
): Promise<boolean> {
  const running = inFlight.get(room);
  if (running) return running;
  const { attempts = 3, retryMs = 800, settleMs = 5000 } = options;
  const run = (async () => {
    try {
      if (!room.name || !mayRequestStagePublishing(room.localParticipant.identity)) return false;
      pending.add(room);
      for (let attempt = 0; attempt < attempts; attempt += 1) {
        const answer = await request(room.name).catch(() => null);
        if (answer && !answer.canPublish) return false;
        if (answer?.applied) {
          const deadline = Date.now() + settleMs;
          while (room.localParticipant.permissions?.canPublish !== true && Date.now() < deadline) await wait(100);
          return room.localParticipant.permissions?.canPublish === true;
        }
        // Not answered, or the room had not registered this person yet.
        if (attempt < attempts - 1) await wait(retryMs);
      }
      return room.localParticipant.permissions?.canPublish === true;
    } finally {
      pending.delete(room);
      inFlight.delete(room);
    }
  })();
  inFlight.set(room, run);
  return run;
}
