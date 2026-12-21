import { createFileRoute, Link } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useMemo, useState } from "react";
import { toast } from "sonner";
import { SectionPage } from "@/components/admin/SectionPage";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useAuth } from "@/lib/auth-context";
import { adminAddFoundingArtist, adminDecideFounding, adminListFounding, adminSearchFoundingCandidates } from "@/lib/founding-100.functions";
import { formatFoundingNumber, foundingTypeAllowed, isFoundingMemberType, FOUNDING_MEMBER_TYPES, FOUNDING_TOTAL, FOUNDING_TYPE_LABEL, type FoundingMemberType } from "@/lib/founding-100";

export const Route = createFileRoute("/admin/founding-100")({
  head: () => ({ meta: [{ title: "Founding 100 — Admin" }, { name: "robots", content: "noindex" },
    { name: "description", content: "Tunevio admin Founding 100. Authorized administration and account management." },
    { property: "og:title", content: "Founding 100 — Admin" },
    { property: "og:description", content: "Tunevio admin Founding 100. Authorized administration and account management." },
    { property: "og:type", content: "website" },
    { name: "twitter:card", content: "summary_large_image" }] }),
  component: AdminFounding,
});

const TABS = [
  { key: "pending", label: "Pending" },
  { key: "approved", label: "Members" },
  { key: "rejected", label: "Rejected" },
  { key: "revoked", label: "Revoked" },
  { key: "slots", label: "All 100 positions" },
  { key: "history", label: "History" },
] as const;
type Tab = (typeof TABS)[number]["key"];
const ACTION_LABEL: Record<string, string> = { applied: "Applied", approve: "Approved", reject: "Rejected", revoke: "Revoked", restore: "Restored", added: "Added by admin" };

const typeLabel = (value: unknown) => FOUNDING_TYPE_LABEL[isFoundingMemberType(value) ? value : "artist"];

function parseNumber(value: string): number | null | "invalid" {
  const t = value.trim();
  if (!t) return null;
  const n = Number(t);
  return Number.isInteger(n) && n >= 1 && n <= FOUNDING_TOTAL ? n : "invalid";
}

function AdminFounding() {
  const auth = useAuth();
  const isAdmin = auth.roles.includes("admin");
  const qc = useQueryClient();
  const listFn = useServerFn(adminListFounding);
  const decideFn = useServerFn(adminDecideFounding);
  const addFn = useServerFn(adminAddFoundingArtist);
  const [tab, setTab] = useState<Tab>("pending");
  const [q, setQ] = useState("");
  const [numbers, setNumbers] = useState<Record<string, string>>({});
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState<string | null>(null);
  const [addQ, setAddQ] = useState("");
  const [addNumber, setAddNumber] = useState("");
  const [addType, setAddType] = useState<FoundingMemberType>("artist");
  const searchFn = useServerFn(adminSearchFoundingCandidates);

  const data = useQuery({ queryKey: ["admin-founding-100"], queryFn: () => listFn(), enabled: isAdmin });
  const addTerm = addQ.trim();
  const directory = useQuery({ queryKey: ["admin-founding-search", addTerm], queryFn: () => searchFn({ data: { q: addTerm } }), enabled: isAdmin && addTerm.length >= 2, staleTime: 30_000 });
  const rows: any[] = data.data?.rows ?? [];
  const events: any[] = data.data?.events ?? [];

  const byNumber = useMemo(() => new Map(rows.filter((r) => r.membership_number).map((r) => [r.membership_number as number, r])), [rows]);
  const count = (status: string) => rows.filter((r) => r.status === status).length;
  const members = count("approved");
  const available = FOUNDING_TOTAL - byNumber.size;
  const nextNumber = useMemo(() => { for (let n = 1; n <= FOUNDING_TOTAL; n++) if (!byNumber.has(n)) return n; return null; }, [byNumber]);

  const needle = q.trim().toLowerCase();
  const visible = rows.filter((r) => r.status === tab).filter((r) => !needle
    || [r.artist_name, r.profileName, r.genre, typeLabel(r.member_type), r.membership_number ? formatFoundingNumber(r.membership_number) : ""].some((v) => String(v ?? "").toLowerCase().includes(needle)))
    .sort((a, b) => (a.membership_number ?? 999) - (b.membership_number ?? 999) || a.applied_at.localeCompare(b.applied_at));

  const refresh = () => Promise.all([qc.invalidateQueries({ queryKey: ["admin-founding-100"] }), qc.invalidateQueries({ queryKey: ["founding-100"] })]);
  const decide = async (row: any, action: "approve" | "reject" | "revoke" | "restore") => {
    const number = action === "approve" ? parseNumber(numbers[row.id] ?? "") : null;
    if (number === "invalid") { toast.error("Enter a number from 1 to 100, or leave it blank."); return; }
    if (action === "revoke" && !window.confirm(`Revoke ${row.artist_name}'s membership? Number ${formatFoundingNumber(row.membership_number)} stays retired and is never given to anyone else.`)) return;
    setBusy(row.id);
    try {
      const res = await decideFn({ data: { id: row.id, action, number, note: note || undefined } });
      toast.success(action === "approve" && res.number ? `Approved as ${formatFoundingNumber(res.number)}` : "Saved and logged");
      setNote("");
      await refresh();
    } catch (e: any) { toast.error(e?.message ?? "That change could not be saved."); }
    finally { setBusy(null); }
  };
  const add = async (artistId: string, name: string) => {
    const number = parseNumber(addNumber);
    if (number === "invalid") { toast.error("Enter a number from 1 to 100, or leave it blank."); return; }
    setBusy(artistId);
    try {
      const res = await addFn({ data: { artistId, number, memberType: addType, note: note || undefined } });
      toast.success(`${name} is now ${formatFoundingNumber(res.number)}`);
      setAddQ(""); setAddNumber(""); setNote("");
      await refresh();
    } catch (e: any) { toast.error(e?.message ?? "That member could not be added."); }
    finally { setBusy(null); }
  };

  const addNeedle = addQ.trim().toLowerCase();
  const existing = new Set(rows.map((r) => r.artist_id));
  const candidates = addNeedle.length >= 2
    ? (directory.data ?? []).filter((a) => !existing.has(a.id)).slice(0, 8)
    : [];

  return (
    <SectionPage title="Founding 100" subtitle="Review applications, assign permanent numbers and manage memberships. Every change is logged."
      stats={[
        { label: "Founding members", value: `${members}/${FOUNDING_TOTAL}` },
        { label: "Numbers available", value: available },
        { label: "Pending review", value: count("pending") },
        { label: "Retired numbers", value: count("revoked") },
      ]}>
      {data.isError && <p role="alert" className="mb-4 text-sm text-destructive">Founding 100 records could not be loaded.</p>}
      <p className="mb-5 rounded-xl border border-border px-4 py-3 text-center text-lg font-black tracking-widest">
        FOUNDING MEMBERS: <span className="text-brand-cyan">{data.isPending ? "…" : `${members}/${FOUNDING_TOTAL}`}</span>
      </p>

      <div className="mb-4 flex flex-wrap gap-2" role="tablist">
        {TABS.map((t) => (
          <button key={t.key} role="tab" aria-selected={tab === t.key} onClick={() => setTab(t.key)}
            className={`rounded-full border px-3 py-1.5 text-sm font-semibold ${tab === t.key ? "border-brand-cyan bg-primary/15 text-brand-cyan" : "border-border text-muted-foreground hover:text-foreground"}`}>
            {t.label}{["pending", "approved", "rejected", "revoked"].includes(t.key) ? ` (${count(t.key)})` : ""}
          </button>
        ))}
      </div>

      {tab !== "slots" && tab !== "history" && (
        <div className="mb-4 grid gap-2 sm:grid-cols-2">
          <Input placeholder="Search by name, type, genre or number" value={q} onChange={(e) => setQ(e.target.value)} />
          <Input placeholder="Note for the history (optional)" maxLength={500} value={note} onChange={(e) => setNote(e.target.value)} />
        </div>
      )}

      {tab === "slots" ? (
        <ol className="grid grid-cols-5 gap-1.5 sm:grid-cols-10">
          {Array.from({ length: FOUNDING_TOTAL }, (_, i) => i + 1).map((n) => {
            const r = byNumber.get(n);
            const state = !r ? "open" : r.status === "approved" ? "member" : "retired";
            const label = !r ? "Available" : `${r.profileName ?? r.artist_name}${state === "retired" ? " (revoked, retired)" : ""}`;
            return <li key={n}><span className="founding-slot" data-state={state} title={label} aria-label={`${formatFoundingNumber(n)}: ${label}`}>{String(n).padStart(3, "0")}</span></li>;
          })}
        </ol>
      ) : tab === "history" ? (
        events.length === 0 ? <p className="text-sm text-muted-foreground">No history yet.</p> : (
          <ul className="divide-y divide-border text-sm">
            {events.map((e) => (
              <li key={e.id} className="flex flex-wrap items-baseline gap-x-3 gap-y-1 py-2">
                <span className="font-semibold">{ACTION_LABEL[e.action] ?? e.action}</span>
                <span>{e.artist_name ?? "Member"}</span>
                {e.membership_number && <span className="font-bold text-brand-cyan">{formatFoundingNumber(e.membership_number)}</span>}
                <span className="text-xs text-muted-foreground">{new Date(e.created_at).toLocaleString()}{e.action !== "applied" && e.actorName ? ` · by ${e.actorName}` : ""}</span>
                {e.note && <span className="w-full text-xs text-muted-foreground">Note: {e.note}</span>}
              </li>
            ))}
          </ul>
        )
      ) : data.isPending ? <p role="status" className="text-sm text-muted-foreground">Loading…</p>
        : visible.length === 0 ? <p className="rounded-xl border border-dashed border-border p-8 text-center text-sm text-muted-foreground">Nothing here.</p> : (
        <ul className="space-y-3">
          {visible.map((r) => (
            <li key={r.id} className="rounded-xl border border-border p-4">
              <div className="flex flex-wrap items-start gap-3">
                <Avatar className="h-12 w-12 shrink-0">
                  <AvatarImage src={r.avatarUrl ?? undefined} alt="" className="object-cover" />
                  <AvatarFallback>{String(r.artist_name).slice(0, 2).toUpperCase()}</AvatarFallback>
                </Avatar>
                <div className="min-w-0 flex-1">
                  <p className="font-semibold">
                    {r.membership_number && <span className="mr-2 font-black text-brand-cyan">{formatFoundingNumber(r.membership_number)}</span>}
                    {r.artist_name}
                    {r.profileName && r.profileName !== r.artist_name && <span className="ml-2 text-xs font-normal text-muted-foreground">Profile: {r.profileName}</span>}
                  </p>
                  <p className="text-xs text-muted-foreground"><span className="font-semibold text-foreground">{typeLabel(r.member_type)}</span> · {r.genre ?? "No genre given"} · Applied {new Date(r.applied_at).toLocaleDateString()}{r.decided_at ? ` · Decided ${new Date(r.decided_at).toLocaleDateString()}` : ""}</p>
                  {r.bio && <p className="mt-2 whitespace-pre-wrap break-words text-sm">{r.bio}</p>}
                  <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-xs">
                    {r.artist_id ? <Link to="/artist/$id" params={{ id: r.publicId }} className="font-semibold text-brand-cyan hover:underline">View profile</Link> : <span className="text-muted-foreground">Account deleted</span>}
                    {r.link && /^https?:\/\//i.test(r.link) && <a href={r.link} target="_blank" rel="noopener noreferrer nofollow" className="break-all font-semibold text-brand-cyan hover:underline">{r.link}</a>}
                  </div>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  {(r.status === "pending" || r.status === "rejected") && (
                    <>
                      <Input aria-label="Membership number" inputMode="numeric" className="w-24" placeholder={nextNumber ? `Next: ${nextNumber}` : "Full"}
                        value={numbers[r.id] ?? ""} onChange={(e) => setNumbers((m) => ({ ...m, [r.id]: e.target.value }))} />
                      <Button size="sm" disabled={busy === r.id || !nextNumber} onClick={() => decide(r, "approve")}>Approve</Button>
                    </>
                  )}
                  {r.status === "pending" && <Button size="sm" variant="outline" disabled={busy === r.id} onClick={() => decide(r, "reject")}>Reject</Button>}
                  {r.status === "approved" && <Button size="sm" variant="destructive" disabled={busy === r.id} onClick={() => decide(r, "revoke")}>Revoke</Button>}
                  {r.status === "revoked" && <Button size="sm" disabled={busy === r.id || !r.artist_id} onClick={() => decide(r, "restore")}>Restore</Button>}
                </div>
              </div>
            </li>
          ))}
        </ul>
      )}

      <section className="mt-8 rounded-xl border border-border p-4">
        <h2 className="font-semibold">Add a member directly</h2>
        <p className="mb-3 text-sm text-muted-foreground">Give a membership to any artist, listener, DJ, host or label who has not applied. Leave the number blank to use the next open one.</p>
        <div className="mb-3 flex flex-wrap gap-2" role="group" aria-label="Member type">
          {FOUNDING_MEMBER_TYPES.map((t) => (
            <button key={t} type="button" aria-pressed={addType === t} onClick={() => setAddType(t)}
              className={`rounded-full border px-3 py-1.5 text-sm font-semibold ${addType === t ? "border-brand-cyan bg-primary/15 text-brand-cyan" : "border-border text-muted-foreground hover:text-foreground"}`}>
              {FOUNDING_TYPE_LABEL[t]}
            </button>
          ))}
        </div>
        <div className="grid gap-2 sm:grid-cols-[1fr_8rem]">
          <Input placeholder="Search members by name" value={addQ} onChange={(e) => setAddQ(e.target.value)} />
          <Input aria-label="Membership number" inputMode="numeric" placeholder={nextNumber ? `Next: ${nextNumber}` : "Full"} value={addNumber} onChange={(e) => setAddNumber(e.target.value)} />
        </div>
        {addNeedle.length >= 2 && (
          <ul className="mt-3 space-y-1">
            {directory.isPending && <li className="text-sm text-muted-foreground">Searching…</li>}
            {!directory.isPending && candidates.length === 0 && <li className="text-sm text-muted-foreground">No matching members without a Founding 100 record.</li>}
            {candidates.map((a) => (
              <li key={a.id} className="flex items-center justify-between gap-3 rounded-md px-2 py-1.5 hover:bg-muted">
                <span className="min-w-0 truncate text-sm">{a.name}{a.username ? <span className="text-muted-foreground"> @{a.username}</span> : null}</span>
                <Button size="sm" disabled={busy === a.id || !nextNumber || !foundingTypeAllowed(addType, a.roles)} title={foundingTypeAllowed(addType, a.roles) ? undefined : `This account is not set up as ${addType === "artist" ? "an artist" : "a host"}`} onClick={() => add(a.id, a.name)}>Add as {FOUNDING_TYPE_LABEL[addType]}</Button>
              </li>
            ))}
          </ul>
        )}
      </section>
    </SectionPage>
  );
}
