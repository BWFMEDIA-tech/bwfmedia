import { useEffect } from "react";
import { useRoomContext } from "@livekit/components-react";
import { ConnectionState, RoomEvent } from "livekit-client";
import { setStagePromoPresence } from "@/lib/stage-promo";

/** Observes the existing connection only, never creates a room or publishes media. */
export function StagePromoPresence({ streamId }: { streamId: string }) {
  const room = useRoomContext();
  useEffect(() => {
    const source = Symbol("stage-promo");
    const update = () => {
      const ids = new Set<string>();
      if (room.state === ConnectionState.Connected) {
        if (room.localParticipant.identity) ids.add(room.localParticipant.identity);
        room.remoteParticipants.forEach((person) => ids.add(person.identity));
      }
      setStagePromoPresence(source, { streamId, ids });
    };
    update();
    room.on(RoomEvent.ParticipantConnected, update);
    room.on(RoomEvent.ParticipantDisconnected, update);
    room.on(RoomEvent.ConnectionStateChanged, update);
    return () => {
      room.off(RoomEvent.ParticipantConnected, update);
      room.off(RoomEvent.ParticipantDisconnected, update);
      room.off(RoomEvent.ConnectionStateChanged, update);
      setStagePromoPresence(source, null);
    };
  }, [room, streamId]);
  return null;
}