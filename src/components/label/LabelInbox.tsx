import { Link } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { listNotifications, markAllNotificationsRead, markNotificationRead } from "@/lib/notifications.functions";
import { useUnreadCount } from "@/components/UnreadBadge";
import { EmptyState, LabelCard, SectionHeader } from "./command-shell";
import type { LabelContext } from "@/lib/label-command.functions";

export function LabelInbox({ context }: { context: LabelContext }) {
  const qc = useQueryClient();
  const unread = useUnreadCount("notifications");
  const runList = useServerFn(listNotifications);
  const runRead = useServerFn(markNotificationRead);
  const runReadAll = useServerFn(markAllNotificationsRead);

  const q = useQuery({
    queryKey: ["label-inbox-notifications"],
    queryFn: () => runList({ data: { limit: 40 } }),
    retry: false,
  });

  const read = useMutation({
    mutationFn: (id: string) => runRead({ data: { id } }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["label-inbox-notifications"] });
      qc.invalidateQueries({ queryKey: ["label-context", context.label.id] });
    },
    onError: (e: any) => toast.error(e?.message ?? "Could not mark this as read"),
  });

  const readAll = useMutation({
    mutationFn: () => runReadAll(),
    onSuccess: () => {
      toast.success("All notifications marked read");
      qc.invalidateQueries({ queryKey: ["label-inbox-notifications"] });
    },
    onError: (e: any) => toast.error(e?.message ?? "Could not update notifications"),
  });

  const rows = (q.data?.notifications ?? []) as Array<{
    id: string; title: string; body: string | null; link: string | null;
    read_at: string | null; created_at: string;
  }>;

  return (
    <div>
      <SectionHeader
        title="Inbox"
        subtitle={`${unread} unread notification${unread === 1 ? "" : "s"} on your account.`}
        action={
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => readAll.mutate()}
              disabled={readAll.isPending || unread === 0}
              className="rounded-xl border border-white/12 px-4 py-2.5 text-xs font-semibold text-bone/75 transition hover:text-bone disabled:opacity-40"
            >
              Mark all read
            </button>
            <Link to="/notifications" className="rounded-xl bg-brand-blue px-4 py-2.5 text-xs font-bold text-bone transition hover:brightness-125">
              Open full inbox
            </Link>
          </div>
        }
      />

      <LabelCard title={`Latest notifications (${rows.length})`}>
        {q.isError ? (
          <EmptyState text={(q.error as any)?.message ?? "Could not load notifications"} />
        ) : !q.data ? (
          <div className="space-y-2">{[0, 1, 2].map((k) => <div key={k} className="h-14 animate-pulse rounded-xl bg-white/5" />)}</div>
        ) : rows.length === 0 ? (
          <EmptyState text="Nothing in your inbox yet." />
        ) : (
          <ul className="space-y-2.5">
            {rows.map((n) => (
              <li
                key={n.id}
                className={`rounded-xl border p-3 ${n.read_at ? "border-white/8 bg-black/20" : "border-brand-blue/35 bg-brand-blue/[0.07]"}`}
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="truncate text-sm font-bold text-bone">{n.title}</p>
                    {n.body ? <p className="mt-1 text-[11px] text-bone/55">{n.body}</p> : null}
                    <p className="mt-1 text-[10px] text-bone/35">
                      {new Date(n.created_at).toLocaleString(undefined, { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" })}
                    </p>
                  </div>
                  {!n.read_at ? (
                    <button
                      type="button"
                      onClick={() => read.mutate(n.id)}
                      className="shrink-0 rounded-lg border border-white/12 px-2.5 py-1.5 text-[11px] font-semibold text-bone/70 hover:text-bone"
                    >
                      Mark read
                    </button>
                  ) : null}
                </div>
              </li>
            ))}
          </ul>
        )}
      </LabelCard>
    </div>
  );
}
