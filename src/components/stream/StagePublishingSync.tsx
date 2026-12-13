import { useEffect, useRef } from "react";
import { useRoomContext } from "@livekit/components-react";
import { ConnectionState, RoomEvent } from "livekit-client";
import { useServerFn } from "@tanstack/react-start";
import { syncMyStagePublishing } from "@/lib/livekit.functions";
import { markStagePublishingPending, mayRequestStagePublishing, requestStagePublishing } from "@/lib/stage-publishing";

/** Must be rendered inside a <LiveKitRoom>. Asks for speaking rights after every join. */
export function StagePublishingSync() {
  const room = useRoomContext();
  const sync = useServerFn(syncMyStagePublishing);
  const syncRef = useRef(sync);
  useEffect(() => { syncRef.current = sync; }, [sync]);

  useEffect(() => {
    if (!room) return;
    const run = () => {
      if (!mayRequestStagePublishing(room.localParticipant?.identity)) return;
      void requestStagePublishing(room, (roomName) => syncRef.current({ data: { roomName } }));
    };
    if (room.state === ConnectionState.Connected) run();
    // Until the first answer arrives the screens wait quietly.
    else markStagePublishingPending(room);
    room.on(RoomEvent.Connected, run);
    room.on(RoomEvent.Reconnected, run);
    return () => {
      room.off(RoomEvent.Connected, run);
      room.off(RoomEvent.Reconnected, run);
    };
  }, [room]);

  return null;
}
