import type { ReactNode } from "react";
import { cn } from "@/lib/utils";
import logoAsset from "@/assets/tunevio-cyan-silver-logo.webp.asset.json";

/** The single approved account-entry design: black screen with a soft cyan and electric-blue glow, solid dark card, no media behind it. */
export function AccountScreen({ children, className, details }: { children: ReactNode; className?: string; details?: boolean }) {
  return (
    <div className="tunevio-account-screen text-bone">
      <div data-details={details} className={cn("tunevio-account-card w-full max-w-sm rounded-2xl border border-border p-4 sm:p-8", className)}>
        <div className="mb-5 flex justify-center">
          <img src={logoAsset.url} alt="Tunevio" width={1920} height={640} className="h-10 w-auto sm:h-12" />
        </div>
        {children}
      </div>
    </div>
  );
}
