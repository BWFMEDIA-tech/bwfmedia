import { useServerFn } from "@tanstack/react-start";
import { useQuery } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import { Download } from "lucide-react";
import { getLabelRoyalties, type LabelContext } from "@/lib/label-command.functions";
import {
  EmptyState, LabelAvatar, LabelCard, LabelStat, SectionHeader, compactNum, money,
} from "./command-shell";

function downloadStatement(month: string, rows: Array<{ month: string; total_cents: number; paid_cents: number; pending_cents: number; streams: number }>) {
  const header = "month,total_cents,paid_cents,pending_cents,streams\n";
  const body = rows.map((r) => `${r.month},${r.total_cents},${r.paid_cents},${r.pending_cents},${r.streams}`).join("\n");
  const blob = new Blob([header + body], { type: "text/csv" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `tunevio-label-statement-${month}.csv`;
  a.click();
  URL.revokeObjectURL(url);
}

export function LabelRoyalties({ context }: { context: LabelContext }) {
  const runRoyalties = useServerFn(getLabelRoyalties);
  const q = useQuery({
    queryKey: ["label-royalties", context.label.id],
    queryFn: () => runRoyalties({ data: { labelId: context.label.id } }),
    retry: false,
    enabled: context.can.viewEarnings,
  });

  if (!context.can.viewEarnings) {
    return <EmptyState text="Your role does not include financial access. A finance, owner or manager seat can see royalties." />;
  }

  return (
    <div>
      <SectionHeader
        title="Royalties & Earnings"
        subtitle="Royalties earned by your active roster, straight from the payout ledger."
        action={
          q.data && q.data.history.length > 0 ? (
            <button
              type="button"
              onClick={() => downloadStatement(
                q.data!.history[q.data!.history.length - 1]?.month ?? "all",
                q.data!.history,
              )}
              className="inline-flex items-center gap-2 rounded-xl border border-white/12 px-4 py-2.5 text-xs font-semibold text-bone/80 transition hover:border-brand-cyan/40 hover:text-bone"
            >
              <Download className="h-3.5 w-3.5" /> Download statement
            </button>
          ) : null
        }
      />

      {q.isError ? (
        <EmptyState text={(q.error as any)?.message ?? "Could not load royalties"} />
      ) : !q.data ? (
        <div className="grid gap-3 sm:grid-cols-4">{[0, 1, 2, 3].map((k) => <div key={k} className="h-28 animate-pulse rounded-2xl bg-white/5" />)}</div>
      ) : (
        <>
          <div className="mb-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <LabelStat label="Total Royalties" value={money(q.data.totals.total_cents)} icon={Download} />
            <LabelStat label="Paid Out" value={money(q.data.totals.paid_cents)} icon={Download} />
            <LabelStat label="Pending" value={money(q.data.totals.pending_cents)} icon={Download} />
            <LabelStat label="Streams" value={compactNum(q.data.totals.streams)} icon={Download} />
          </div>

          <div className="grid gap-4 xl:grid-cols-2">
            <LabelCard title="Per-artist royalties">
              {q.data.artists.length === 0 ? (
                <EmptyState text="No royalty activity for your roster yet. Earnings appear here once streams generate revenue." />
              ) : (
                <ul className="space-y-2.5">
                  {q.data.artists.map((a) => (
                    <li key={a.artist_id} className="flex items-center gap-3 rounded-xl border border-white/8 bg-black/30 p-3">
                      <LabelAvatar src={a.profile?.avatar_url} name={a.profile?.display_name} size={36} />
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm font-bold text-bone">{a.profile?.display_name ?? "Artist"}</p>
                        <p className="text-[11px] text-bone/40">
                          {compactNum(a.total_streams)} streams · {a.months} month{a.months === 1 ? "" : "s"}
                        </p>
                      </div>
                      <div className="text-right">
                        <p className="text-sm font-bold text-success">{money(a.total_cents)}</p>
                        <p className="text-[11px] text-bone/40">{money(a.pending_cents)} pending</p>
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </LabelCard>

            <LabelCard title="Monthly history">
              {q.data.history.length === 0 ? (
                <EmptyState text="No monthly royalty records yet." />
              ) : (
                <div className="max-h-[360px] space-y-2 overflow-y-auto pr-1">
                  {q.data.history.map((h) => (
                    <div key={h.month} className="flex items-center justify-between gap-3 rounded-xl border border-white/8 bg-black/30 px-3 py-2.5">
                      <span className="text-xs font-bold text-bone">{h.month}</span>
                      <span className="text-[11px] text-bone/45">{compactNum(h.streams)} streams</span>
                      <span className="text-xs font-bold text-success">{money(h.total_cents)}</span>
                      <span className="text-[11px] text-bone/45">{money(h.paid_cents)} paid</span>
                      <span className="text-[11px] text-amber-300">{money(h.pending_cents)} pending</span>
                    </div>
                  ))}
                </div>
              )}
            </LabelCard>
          </div>

          <div className="mt-4 flex flex-wrap gap-2">
            <Link to="/settings/payouts" search={{ refresh: undefined }} className="rounded-xl border border-white/12 px-4 py-2.5 text-xs font-semibold text-bone/75 hover:text-bone">
              Payout settings
            </Link>
            <Link to="/settings/billing" className="rounded-xl border border-white/12 px-4 py-2.5 text-xs font-semibold text-bone/75 hover:text-bone">
              Billing & plan
            </Link>
          </div>
          <p className="mt-3 text-[11px] text-bone/35">
            Payouts are processed by the existing royalty engine. This page reports what that ledger holds; it
            never grants or moves money itself.
          </p>
        </>
      )}
    </div>
  );
}
