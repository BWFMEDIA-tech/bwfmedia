import { useEffect, useRef, useState, type ReactNode } from "react";
import { ChevronDown, ChevronUp } from "lucide-react";
import { Button } from "@/components/ui/button";
import { dockSlideState, dockPullHeight } from "./dock-slide";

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
  const inner = useRef<HTMLDivElement>(null);
  const [pullHeight, setPullHeight] = useState<number | null>(null);
  const swiped = useRef(false);
  return <div className="dock-slide" data-collapsed={collapsed} data-pulling={pullHeight !== null}>
    <Button variant="ghost" aria-label={collapsed ? "Show player" : "Hide player"} aria-expanded={!collapsed}
      className="dock-slide-handle flex h-11 w-full touch-none items-center justify-center rounded-none text-muted-foreground"
      onPointerDown={(e) => { if (!e.isPrimary || e.button !== 0) return; start.current = e.clientY; swiped.current = false; e.currentTarget.setPointerCapture(e.pointerId); }}
      onPointerMove={(e) => { if (start.current === null) return; const delta = e.clientY - start.current; if (Math.abs(delta) > 4) swiped.current = true; if (swiped.current) setPullHeight(dockPullHeight(delta, collapsed, inner.current?.scrollHeight ?? 0)); }}
      onPointerUp={(e) => { if (start.current === null) return; const delta = e.clientY - start.current; setCollapsed((value) => dockSlideState(delta, value)); setPullHeight(null); start.current = null; }}
      onPointerCancel={() => { start.current = null; setPullHeight(null); swiped.current = true; }}
      onClick={() => { if (!swiped.current) setCollapsed((value) => !value); swiped.current = false; }}>
      <span className="flex flex-col items-center gap-0.5"><span className="h-1 w-10 rounded-full bg-muted-foreground/60" />{collapsed ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}</span>
    </Button>
    <div className="dock-slide-content" style={pullHeight === null ? undefined : { gridTemplateRows: `${pullHeight}px` }}><div ref={inner} className="dock-slide-inner" inert={collapsed && !desktop}>{children}</div></div>
  </div>;
}