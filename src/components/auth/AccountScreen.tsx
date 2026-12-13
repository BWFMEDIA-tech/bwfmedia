import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

/** The single approved account-entry design: black screen with a soft cyan and electric-blue glow, solid dark card, no media behind it. */
export function AccountScreen({ children, className, details }: { children: ReactNode; className?: string; details?: boolean }) {
  return (
    <div className="tunevio-account-screen text-bone">
      <div data-details={details} className={cn("tunevio-account-card w-full max-w-sm rounded-2xl border border-border p-4 sm:p-8", className)}>
        <div className="mb-5 inline-flex w-fit items-center gap-2 rounded-full bg-blood/90 px-3 py-1">
          <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-bone" />
          <span className="font-cond text-[10px] font-bold uppercase tracking-[0.3em] text-bone">Tunevio</span>
        </div>
        {children}
      </div>
    </div>
  );
}
