import { useEffect, useRef, useState, type ReactNode } from "react";
import { ChevronDown, ChevronUp } from "lucide-react";
import { Button } from "@/components/ui/button";
import { dockSlideState } from "./dock-slide";

/** Presentation only: children stay mounted so the shared media keeps playing. */
export function DockSlide({ children }: { children: ReactNode }) {
  const [collapsed, setCollapsed] = useState(false);
  const [desktop, setDesktop] = useState(false);
  useEffect(() => {
    const media = window.matchMedia("(min-width: 1024px) and (hover: hover) and (pointer: fine)");
    const sync = () => setDesktop(media.matches && !document.documentElement.classList.contains("native-app"));
    sync(); media.addEventListener("change", sync);
    return () => media.removeEventListener("change", sync);
  }, []);
  const start = useRef<number | null>(null);
  const swiped = useRef(false);
  return <div className="dock-slide" data-collapsed={collapsed}>
    <Button variant="ghost" aria-label={collapsed ? "Show player" : "Hide player"} aria-expanded={!collapsed}
      className="dock-slide-handle flex h-11 w-full touch-none items-center justify-center rounded-none text-muted-foreground"
      onPointerDown={(e) => { start.current = e.clientY; swiped.current = false; e.currentTarget.setPointerCapture(e.pointerId); }}
      onPointerUp={(e) => { if (start.current === null) return; const delta = e.clientY - start.current; swiped.current = Math.abs(delta) >= 24; setCollapsed((value) => dockSlideState(delta, value)); start.current = null; }}
      onPointerCancel={() => { start.current = null; swiped.current = false; }}
      onClick={() => { if (!swiped.current) setCollapsed((value) => !value); swiped.current = false; }}>
      {collapsed ? <ChevronUp className="h-5 w-5" /> : <ChevronDown className="h-5 w-5" />}
    </Button>
    <div className="dock-slide-content"><div className="dock-slide-inner" inert={collapsed && !desktop}>{children}</div></div>
  </div>;
}