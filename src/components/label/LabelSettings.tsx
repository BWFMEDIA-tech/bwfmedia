import { Link } from "@tanstack/react-router";
import { BarChart3, Bell, CreditCard, ShieldCheck, Wallet } from "lucide-react";
import type { LabelContext } from "@/lib/label-command.functions";
import { EmptyState, LabelCard, SectionHeader } from "./command-shell";

export function LabelSettings({ context }: { context: LabelContext }) {
  if (!context.can.editLabel) {
    return <EmptyState text="Only an owner or manager can open label settings." />;
  }

  return (
    <div>
      <SectionHeader title="Settings" subtitle="Plan, payouts and account controls for this label." />

      <div className="grid gap-4 xl:grid-cols-2">
        <LabelCard title="Plan & billing">
          <p className="text-sm text-bone/70">
            Current plan: <span className="font-bold text-brand-cyan">{context.plan?.name ?? "Label Plan"}</span>
          </p>
          <p className="mt-1 text-[11px] text-bone/40">
            {context.plan?.renewsAt
              ? `Renews ${new Date(context.plan.renewsAt).toLocaleDateString(undefined, { month: "long", day: "numeric", year: "numeric" })}`
              : "No active renewal date on file — open billing to see your current term."}
          </p>
          <div className="mt-4 flex flex-wrap gap-2">
            <Link to="/settings/billing" className="inline-flex items-center gap-2 rounded-xl border border-white/12 px-4 py-2.5 text-xs font-semibold text-bone/75 hover:border-brand-cyan/40 hover:text-bone">
              <CreditCard className="h-3.5 w-3.5" /> Manage plan
            </Link>
            <Link to="/settings/payouts" search={{ refresh: undefined }} className="inline-flex items-center gap-2 rounded-xl border border-white/12 px-4 py-2.5 text-xs font-semibold text-bone/75 hover:border-brand-cyan/40 hover:text-bone">
              <Wallet className="h-3.5 w-3.5" /> Payout settings
            </Link>
          </div>
        </LabelCard>

        <LabelCard title="Account controls">
          <div className="flex flex-wrap gap-2">
            <Link to="/settings/security" className="inline-flex items-center gap-2 rounded-xl border border-white/12 px-4 py-2.5 text-xs font-semibold text-bone/75 hover:border-brand-cyan/40 hover:text-bone">
              <ShieldCheck className="h-3.5 w-3.5" /> Security
            </Link>
            <Link to="/settings/notifications" className="inline-flex items-center gap-2 rounded-xl border border-white/12 px-4 py-2.5 text-xs font-semibold text-bone/75 hover:border-brand-cyan/40 hover:text-bone">
              <Bell /> Notification preferences
            </Link>
            <Link to="/artist-analytics" className="inline-flex items-center gap-2 rounded-xl border border-white/12 px-4 py-2.5 text-xs font-semibold text-bone/75 hover:border-brand-cyan/40 hover:text-bone">
              <BarChart3 className="h-3.5 w-3.5" /> Artist analytics
            </Link>
          </div>
          <p className="mt-4 text-[11px] text-bone/35">
            Billing, payouts and security stay on the existing account pages — this section links to them and
            never duplicates them.
          </p>
        </LabelCard>
      </div>
    </div>
  );
}
