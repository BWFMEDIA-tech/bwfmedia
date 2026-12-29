import { useState } from "react";
import { createPortal } from "react-dom";
import { Button } from "@/components/ui/button";
import { AssistantChat, AssistantRobot } from "./AssistantChat";

/** Search-bar robot button that opens the existing assistant. */
export function AssistantLauncher() {
  const [open, setOpen] = useState(false);
  return (
    <>
      {open && createPortal(
        <div className="fixed inset-x-0 bottom-0 top-0 z-[95] flex flex-col overflow-hidden border-0 bg-background pt-[env(safe-area-inset-top)] shadow-2xl md:inset-x-auto md:bottom-6 md:left-auto md:right-6 md:top-auto md:h-[min(70vh,620px)] md:w-[400px] md:rounded-3xl md:border md:border-border md:pt-0">
          <AssistantChat compact onNavigate={() => setOpen(false)} onClose={() => setOpen(false)} />
        </div>, document.body
      )}
      {!open && (
        <Button
          type="button"
          variant="ghost"
          size="icon"
          aria-label="Open Tunevio AI Assistant"
          title="Tunevio AI Assistant"
          onClick={() => setOpen(true)}
          className="h-11 w-11 shrink-0 rounded-full text-brand-cyan hover:bg-accent focus-visible:ring-ring"
        >
          <AssistantRobot className="h-8 w-8" />
        </Button>
      )}
    </>
  );
}
