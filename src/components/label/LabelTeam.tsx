import { useServerFn } from "@tanstack/react-start";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { toast } from "sonner";
import { Copy, Plus, Trash2 } from "lucide-react";
import {
  LABEL_ROLES, LABEL_ROLE_META, createLabelInvite, getLabel, removeMember,
  revokeLabelInvite, setMemberRole, type LabelRole,
} from "@/lib/labels.functions";
import type { LabelContext } from "@/lib/label-command.functions";
import { EmptyState, LabelAvatar, LabelCard, SectionHeader } from "./command-shell";

export function LabelTeam({ context }: { context: LabelContext }) {
  const qc = useQueryClient();
  const runLabel = useServerFn(getLabel);
  const runInvite = useServerFn(createLabelInvite);
  const runSetRole = useServerFn(setMemberRole);
  const runRemove = useServerFn(removeMember);
  const runRevoke = useServerFn(revokeLabelInvite);
  const [email, setEmail] = useState("");
  const [inviteRole, setInviteRole] = useState<LabelRole>("manager");

  const q = useQuery({
    queryKey: ["label", context.label.id],
    queryFn: () => runLabel({ data: { id: context.label.id } }),
    retry: false,
    enabled: context.can.manageTeam,
  });

  const refresh = () => {
    qc.invalidateQueries({ queryKey: ["label", context.label.id] });
    qc.invalidateQueries({ queryKey: ["label-context", context.label.id] });
  };

  const invite = useMutation({
    mutationFn: () => runInvite({ data: { label_id: context.label.id, kind: "team", role: inviteRole, email: email || undefined } }),
    onSuccess: () => { toast.success("Team invite created — copy the link below"); setEmail(""); refresh(); },
    onError: (e: any) => toast.error(e?.message ?? "Could not create the invite"),
  });

  const changeRole = useMutation({
    mutationFn: (v: { id: string; role: LabelRole }) => runSetRole({ data: { id: v.id, label_id: context.label.id, role: v.role } }),
    onSuccess: () => { toast.success("Role updated"); refresh(); },
    onError: (e: any) => toast.error(e?.message ?? "Could not update the role"),
  });

  const remove = useMutation({
    mutationFn: (id: string) => runRemove({ data: { id, label_id: context.label.id } }),
    onSuccess: () => { toast.success("Member removed"); refresh(); },
    onError: (e: any) => toast.error(e?.message ?? "Could not remove the member"),
  });

  const revoke = useMutation({
    mutationFn: (id: string) => runRevoke({ data: { id, label_id: context.label.id } }),
    onSuccess: () => { toast.success("Invite revoked"); refresh(); },
    onError: (e: any) => toast.error(e?.message ?? "Could not revoke the invite"),
  });

  if (!context.can.manageTeam) {
    return <EmptyState text="Only an owner or manager can manage team seats." />;
  }

  const data = q.data as any;
  const members: any[] = data?.members ?? [];
  const invites: any[] = (data?.invites ?? []).filter((i: any) => i.kind === "team");

  return (
    <div>
      <SectionHeader title="Team Members" subtitle="Seats that can act on this label, and the roles they hold." />

      <div className="grid gap-4 xl:grid-cols-2">
        <LabelCard title={`Seats (${members.length})`}>
          {q.isError ? (
            <EmptyState text={(q.error as any)?.message ?? "Could not load your team"} />
          ) : !data ? (
            <div className="space-y-2">{[0, 1].map((k) => <div key={k} className="h-14 animate-pulse rounded-xl bg-white/5" />)}</div>
          ) : (
            <ul className="space-y-2.5">
              {members.map((m) => (
                <li key={m.id} className="flex flex-wrap items-center gap-3 rounded-xl border border-white/8 bg-black/30 p-3">
                  <LabelAvatar src={m.profile?.avatar_url} name={m.profile?.display_name} size={36} />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-bold text-bone">{m.profile?.display_name ?? "Team member"}</p>
                    <p className="text-[11px]" style={{ color: LABEL_ROLE_META[m.role as LabelRole]?.color }}>
                      {LABEL_ROLE_META[m.role as LabelRole]?.label ?? m.role}
                    </p>
                  </div>
                  {m.role !== "owner" ? (
                    <div className="flex items-center gap-2">
                      <select
                        value={m.role}
                        onChange={(e) => changeRole.mutate({ id: m.id, role: e.target.value as LabelRole })}
                        className="rounded-lg border border-white/10 bg-black/60 px-2 py-1.5 text-xs text-bone/80"
                        aria-label={`Role for ${m.profile?.display_name ?? "member"}`}
                      >
                        {LABEL_ROLES
                          .filter((r) => r !== "owner" || context.role === "owner")
                          .map((r) => <option key={r} value={r}>{LABEL_ROLE_META[r].label}</option>)}
                      </select>
                      <button
                        type="button"
                        onClick={() => remove.mutate(m.id)}
                        className="rounded-lg border border-white/10 p-1.5 text-red-300/80 hover:text-red-300"
                        aria-label={`Remove ${m.profile?.display_name ?? "member"}`}
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  ) : null}
                </li>
              ))}
            </ul>
          )}

          <div className="mt-4 flex flex-wrap gap-2 border-t border-white/10 pt-4">
            <input
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="Email (optional)"
              className="min-w-[160px] flex-1 rounded-xl border border-white/10 bg-black/50 px-3 py-2.5 text-sm text-bone outline-none focus:border-brand-cyan"
            />
            <select
              value={inviteRole}
              onChange={(e) => setInviteRole(e.target.value as LabelRole)}
              className="rounded-xl border border-white/10 bg-black/60 px-3 py-2.5 text-sm text-bone/80"
              aria-label="Invite role"
            >
              {LABEL_ROLES.filter((r) => r !== "owner").map((r) => (
                <option key={r} value={r}>{LABEL_ROLE_META[r].label}</option>
              ))}
            </select>
            <button
              type="button"
              onClick={() => invite.mutate()}
              disabled={invite.isPending}
              className="inline-flex items-center gap-2 rounded-xl bg-brand-blue px-4 py-2.5 text-xs font-bold text-bone transition hover:brightness-125 disabled:opacity-40"
            >
              <Plus className="h-3.5 w-3.5" /> Invite
            </button>
          </div>
        </LabelCard>

        <div className="space-y-4">
          <LabelCard title="Role permissions">
            <ul className="space-y-2">
              {LABEL_ROLES.map((r) => (
                <li key={r} className="rounded-xl border border-white/8 bg-black/30 p-3">
                  <p className="text-xs font-bold" style={{ color: LABEL_ROLE_META[r].color }}>{LABEL_ROLE_META[r].label}</p>
                  <p className="mt-1 text-[11px] text-bone/50">{LABEL_ROLE_META[r].blurb}</p>
                </li>
              ))}
            </ul>
          </LabelCard>

          <LabelCard title={`Pending team invites (${invites.length})`}>
            {invites.length === 0 ? (
              <EmptyState text="No open team invites." />
            ) : (
              <ul className="space-y-2">
                {invites.map((i) => {
                  const url = typeof window !== "undefined" ? `${window.location.origin}/label-invite/${i.code}` : i.code;
                  return (
                    <li key={i.id} className="rounded-xl border border-white/8 bg-black/30 p-3">
                      <p className="text-xs font-semibold text-bone">{i.email || "Open invite link"}</p>
                      <p className="mt-1 break-all text-[11px] text-bone/40">{url}</p>
                      <div className="mt-2 flex gap-2">
                        <button
                          type="button"
                          onClick={() => { navigator.clipboard?.writeText(url); toast.success("Invite link copied"); }}
                          className="inline-flex items-center gap-1.5 rounded-lg border border-white/12 px-2.5 py-1.5 text-[11px] font-semibold text-bone/75 hover:text-bone"
                        >
                          <Copy className="h-3 w-3" /> Copy
                        </button>
                        <button
                          type="button"
                          onClick={() => revoke.mutate(i.id)}
                          className="rounded-lg border border-white/10 px-2.5 py-1.5 text-[11px] font-semibold text-red-300/80 hover:text-red-300"
                        >
                          Revoke
                        </button>
                      </div>
                    </li>
                  );
                })}
              </ul>
            )}
          </LabelCard>
        </div>
      </div>
    </div>
  );
}
