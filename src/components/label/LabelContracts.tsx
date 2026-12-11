import { useServerFn } from "@tanstack/react-start";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { toast } from "sonner";
import { ExternalLink, FileText, Paperclip, Plus, Trash2 } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { openContractFile } from "@/lib/open-contract-file";
import {
  CONTRACT_KINDS, CONTRACT_STATUSES, CONTRACT_STATUS_META,
  attachLabelContractFile, createLabelContract, deleteLabelContract,
  getLabelContractFileUrl, listLabelContracts, signLabelContract, updateLabelContract,
  type LabelContext, type LabelContract,
} from "@/lib/label-command.functions";
import { getLabelRoster } from "@/lib/label-command.functions";
import { useAuth } from "@/lib/auth-context";
import {
  EmptyState, LabelAvatar, LabelCard, SectionHeader,
} from "./command-shell";

function formatDate(value: string | null) {
  if (!value) return "—";
  const d = new Date(value);
  return Number.isNaN(d.getTime()) ? value : d.toLocaleDateString(undefined, { month: "short", day: "numeric", year: "numeric" });
}

function ContractDialog({
  open, onOpenChange, context,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  context: LabelContext;
}) {
  const qc = useQueryClient();
  const runCreate = useServerFn(createLabelContract);
  const runAttach = useServerFn(attachLabelContractFile);
  const runRoster = useServerFn(getLabelRoster);

  const [title, setTitle] = useState("");
  const [kind, setKind] = useState<(typeof CONTRACT_KINDS)[number]>("recording");
  const [artistId, setArtistId] = useState("");
  const [effective, setEffective] = useState("");
  const [expiry, setExpiry] = useState("");
  const [renewal, setRenewal] = useState("");
  const [notes, setNotes] = useState("");
  const [file, setFile] = useState<File | null>(null);

  const roster = useQuery({
    queryKey: ["label-roster", context.label.id, 30],
    queryFn: () => runRoster({ data: { labelId: context.label.id, days: 30 } }),
    enabled: open && context.can.manageRoster,
    retry: false,
  });

  const create = useMutation({
    mutationFn: async () => {
      const { id } = await runCreate({
        data: {
          labelId: context.label.id,
          title,
          kind,
          artistId: artistId || null,
          effectiveDate: effective || null,
          expiryDate: expiry || null,
          renewalDate: renewal || null,
          notes: notes || null,
        },
      });
      if (file) {
        const safeName = file.name.replace(/[^\w.\-]+/g, "_").slice(0, 80);
        const path = `${context.label.id}/${id}/${safeName}`;
        const { error } = await supabase.storage.from("label-contracts").upload(path, file, {
          contentType: file.type || "application/octet-stream",
          upsert: false,
        });
        if (error) throw new Error(`Contract saved, but the file could not be stored: ${error.message}`);
        await runAttach({ data: { id, path, fileName: file.name, fileSize: file.size } });
      }
      return id;
    },
    onSuccess: () => {
      toast.success(file ? "Contract and file saved" : "Contract saved");
      setTitle(""); setArtistId(""); setEffective(""); setExpiry(""); setRenewal(""); setNotes(""); setFile(null);
      onOpenChange(false);
      qc.invalidateQueries({ queryKey: ["label-contracts", context.label.id] });
    },
    onError: (e: any) => toast.error(e?.message ?? "Could not save the contract"),
  });

  return (
    <div className={open ? "" : "hidden"}>
      <div className="rounded-2xl border border-white/10 bg-[#0a0a12] p-4 sm:p-5">
        <h2 className="mb-4 text-sm font-bold text-bone">New contract</h2>
        <div className="grid gap-3 sm:grid-cols-2">
          <label className="text-xs text-bone/50">
            Title
            <input
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Exclusive recording agreement"
              className="mt-1 w-full rounded-xl border border-white/10 bg-black/50 px-3 py-2.5 text-sm text-bone outline-none focus:border-brand-cyan"
            />
          </label>
          <label className="text-xs text-bone/50">
            Type
            <select
              value={kind}
              onChange={(e) => setKind(e.target.value as (typeof CONTRACT_KINDS)[number])}
              className="mt-1 w-full rounded-xl border border-white/10 bg-black/60 px-3 py-2.5 text-sm text-bone outline-none"
            >
              {CONTRACT_KINDS.map((k) => <option key={k} value={k}>{k}</option>)}
            </select>
          </label>
          <label className="text-xs text-bone/50">
            Artist
            <select
              value={artistId}
              onChange={(e) => setArtistId(e.target.value)}
              className="mt-1 w-full rounded-xl border border-white/10 bg-black/60 px-3 py-2.5 text-sm text-bone outline-none"
            >
              <option value="">Label-level (no single artist)</option>
              {(roster.data ?? []).map((r) => (
                <option key={r.id} value={r.artist_id}>{r.profile?.display_name ?? "Artist"}</option>
              ))}
            </select>
          </label>
          <label className="text-xs text-bone/50">
            File (PDF, doc or image)
            <input
              type="file"
              accept=".pdf,.doc,.docx,.txt,.png,.jpg,.jpeg,.webp"
              onChange={(e) => setFile(e.target.files?.[0] ?? null)}
              className="mt-1 w-full rounded-xl border border-white/10 bg-black/50 px-3 py-2 text-xs text-bone/70 file:mr-3 file:rounded-lg file:border-0 file:bg-brand-blue file:px-3 file:py-1.5 file:text-xs file:font-bold file:text-bone"
            />
          </label>
          <label className="text-xs text-bone/50">
            Effective date
            <input type="date" value={effective} onChange={(e) => setEffective(e.target.value)} className="mt-1 w-full rounded-xl border border-white/10 bg-black/50 px-3 py-2.5 text-sm text-bone outline-none focus:border-brand-cyan" />
          </label>
          <label className="text-xs text-bone/50">
            Expiry date
            <input type="date" value={expiry} onChange={(e) => setExpiry(e.target.value)} className="mt-1 w-full rounded-xl border border-white/10 bg-black/50 px-3 py-2.5 text-sm text-bone outline-none focus:border-brand-cyan" />
          </label>
          <label className="text-xs text-bone/50">
            Renewal date
            <input type="date" value={renewal} onChange={(e) => setRenewal(e.target.value)} className="mt-1 w-full rounded-xl border border-white/10 bg-black/50 px-3 py-2.5 text-sm text-bone outline-none focus:border-brand-cyan" />
          </label>
          <label className="text-xs text-bone/50 sm:col-span-2">
            Notes
            <textarea
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              rows={3}
              className="mt-1 w-full rounded-xl border border-white/10 bg-black/50 px-3 py-2.5 text-sm text-bone outline-none focus:border-brand-cyan"
            />
          </label>
        </div>
        <div className="mt-4 flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => create.mutate()}
            disabled={!title.trim() || create.isPending}
            className="rounded-xl bg-brand-blue px-4 py-2.5 text-xs font-bold text-bone transition hover:brightness-125 disabled:opacity-40"
          >
            {create.isPending ? "Saving…" : "Save contract"}
          </button>
          <button
            type="button"
            onClick={() => onOpenChange(false)}
            className="rounded-xl border border-white/12 px-4 py-2.5 text-xs font-semibold text-bone/70 hover:text-bone"
          >
            Cancel
          </button>
        </div>
        <p className="mt-3 text-[11px] text-bone/35">
          Files are stored privately: only your label team and the named artist can open them. A contract is
          never marked active until both sides have actually confirmed.
        </p>
      </div>
    </div>
  );
}

export function LabelContracts({ context }: { context: LabelContext }) {
  const qc = useQueryClient();
  const auth = useAuth();
  const runList = useServerFn(listLabelContracts);
  const runSign = useServerFn(signLabelContract);
  const runUpdate = useServerFn(updateLabelContract);
  const runDelete = useServerFn(deleteLabelContract);
  const runFileUrl = useServerFn(getLabelContractFileUrl);
  const [open, setOpen] = useState(false);
  const [openingFileId, setOpeningFileId] = useState<string | null>(null);

  const q = useQuery({
    queryKey: ["label-contracts", context.label.id],
    queryFn: () => runList({ data: { labelId: context.label.id } }),
    retry: false,
  });

  const refresh = () => qc.invalidateQueries({ queryKey: ["label-contracts", context.label.id] });

  const sign = useMutation({
    mutationFn: (v: { id: string; side: "label" | "artist" }) => runSign({ data: { id: v.id, side: v.side } }),
    onSuccess: () => { toast.success("Signature confirmed"); refresh(); },
    onError: (e: any) => toast.error(e?.message ?? "Could not confirm the signature"),
  });

  const setStatus = useMutation({
    mutationFn: (v: { id: string; status: (typeof CONTRACT_STATUSES)[number] }) =>
      runUpdate({ data: { id: v.id, status: v.status } }),
    onSuccess: () => { toast.success("Contract updated"); refresh(); },
    onError: (e: any) => toast.error(e?.message ?? "Could not update the contract"),
  });

  const remove = useMutation({
    mutationFn: (id: string) => runDelete({ data: { id } }),
    onSuccess: () => { toast.success("Contract deleted"); refresh(); },
    onError: (e: any) => toast.error(e?.message ?? "Could not delete the contract"),
  });

  async function openFile(id: string) {
    setOpeningFileId(id);
    try {
      await openContractFile(() => runFileUrl({ data: { id } }));
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not open this contract");
    } finally {
      setOpeningFileId(null);
    }
  }

  const canManage = context.can.editLabel;

  return (
    <div>
      <SectionHeader
        title="Contracts"
        subtitle="Agreements held against your roster. Only your label team and the named artist can see them."
        action={canManage ? (
          <button
            type="button"
            onClick={() => setOpen((v) => !v)}
            className="inline-flex items-center gap-2 rounded-xl bg-brand-blue px-4 py-2.5 text-xs font-bold text-bone transition hover:brightness-125"
          >
            <Plus className="h-3.5 w-3.5" /> {open ? "Close" : "Upload contract"}
          </button>
        ) : null}
      />

      {open && canManage ? <div className="mb-4"><ContractDialog open={open} onOpenChange={setOpen} context={context} /></div> : null}

      <LabelCard title={`Contracts (${q.data?.length ?? 0})`}>
        {q.isError ? (
          <EmptyState text={(q.error as any)?.message ?? "Could not load contracts"} />
        ) : !q.data ? (
          <div className="space-y-2">{[0, 1].map((k) => <div key={k} className="h-20 animate-pulse rounded-xl bg-white/5" />)}</div>
        ) : q.data.length === 0 ? (
          <EmptyState text="No contracts stored yet." />
        ) : (
          <ul className="space-y-3">
            {q.data.map((c: LabelContract) => {
              const meta = CONTRACT_STATUS_META[c.status] ?? CONTRACT_STATUS_META.draft;
              const isNamedArtist = !!c.artist_id && c.artist_id === auth.user?.id;
              return (
                <li key={c.id} className="rounded-xl border border-white/8 bg-black/30 p-3">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="flex min-w-0 items-start gap-3">
                      <span className="mt-0.5 inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-brand-blue/20 text-brand-cyan">
                        <FileText className="h-4 w-4" />
                      </span>
                      <div className="min-w-0">
                        <p className="truncate text-sm font-bold text-bone">{c.title}</p>
                        <p className="text-[11px] capitalize text-bone/40">{c.kind}</p>
                        {c.artist ? (
                          <span className="mt-1 inline-flex items-center gap-1.5 text-[11px] text-bone/55">
                            <LabelAvatar src={c.artist.avatar_url} name={c.artist.display_name} size={18} />
                            {c.artist.display_name ?? "Artist"}
                          </span>
                        ) : null}
                      </div>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className={`rounded-full px-2 py-1 text-[11px] font-semibold ${meta.className}`}>{meta.label}</span>
                      {canManage ? (
                        <select
                          value={c.status}
                          onChange={(e) => setStatus.mutate({ id: c.id, status: e.target.value as (typeof CONTRACT_STATUSES)[number] })}
                          className="rounded-lg border border-white/10 bg-black/60 px-2 py-1 text-[11px] text-bone/80"
                          aria-label={`Change status of ${c.title}`}
                        >
                          {CONTRACT_STATUSES.map((s) => <option key={s} value={s}>{CONTRACT_STATUS_META[s].label}</option>)}
                        </select>
                      ) : null}
                    </div>
                  </div>

                  <dl className="mt-3 grid gap-2 text-[11px] sm:grid-cols-4">
                    <div><dt className="text-bone/35">Effective</dt><dd className="text-bone/75">{formatDate(c.effective_date)}</dd></div>
                    <div><dt className="text-bone/35">Expires</dt><dd className="text-bone/75">{formatDate(c.expiry_date)}</dd></div>
                    <div><dt className="text-bone/35">Renewal</dt><dd className="text-bone/75">{formatDate(c.renewal_date)}</dd></div>
                    <div>
                      <dt className="text-bone/35">Signatures</dt>
                      <dd className="text-bone/75">
                        Label {c.label_signed_at ? "confirmed" : "pending"} · Artist{" "}
                        {c.artist_id ? (c.artist_signed_at ? "confirmed" : "pending") : "n/a"}
                      </dd>
                    </div>
                  </dl>

                  {c.notes ? <p className="mt-2 whitespace-pre-wrap text-[11px] text-bone/50">{c.notes}</p> : null}

                  <div className="mt-3 flex flex-wrap items-center gap-2">
                    {c.file_path ? (
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={() => void openFile(c.id)}
                        disabled={openingFileId !== null}
                        aria-label={`Open contract file: ${c.file_name ?? c.title}`}
                        className="max-w-full text-bone/75"
                      >
                        <Paperclip className="h-3 w-3" />
                        <span className="truncate">{openingFileId === c.id ? "Opening…" : c.file_name ?? "Open file"}</span>
                      </Button>
                    ) : (
                      <span className="text-[11px] text-bone/30">No file attached</span>
                    )}
                    {canManage && !c.label_signed_at ? (
                      <button
                        type="button"
                        onClick={() => sign.mutate({ id: c.id, side: "label" })}
                        className="rounded-lg bg-brand-blue px-2.5 py-1.5 text-[11px] font-bold text-bone hover:brightness-125"
                      >
                        Confirm label signature
                      </button>
                    ) : null}
                    {isNamedArtist && !c.artist_signed_at ? (
                      <button
                        type="button"
                        onClick={() => sign.mutate({ id: c.id, side: "artist" })}
                        className="rounded-lg bg-brand-blue px-2.5 py-1.5 text-[11px] font-bold text-bone hover:brightness-125"
                      >
                        Confirm my signature
                      </button>
                    ) : null}
                    {canManage ? (
                      <button
                        type="button"
                        onClick={() => remove.mutate(c.id)}
                        className="ml-auto inline-flex items-center gap-1.5 rounded-lg border border-white/10 px-2.5 py-1.5 text-[11px] font-semibold text-red-300/80 hover:text-red-300"
                      >
                        <Trash2 className="h-3 w-3" /> Delete
                      </button>
                    ) : null}
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </LabelCard>

      <p className="mt-3 text-[11px] text-bone/35">
        Signature confirmations are recorded per side. A contract can only become active once the label and the
        named artist have both confirmed — nothing here claims a signature that has not happened.
      </p>
    </div>
  );
}
