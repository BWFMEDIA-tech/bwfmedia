import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { ArrowLeft, ClipboardCheck, FileText } from "lucide-react";
import { toast } from "sonner";
import { useAuth } from "@/lib/auth-context";
import { supabase } from "@/integrations/supabase/client";
import type { Database } from "@/integrations/supabase/types";
import { ACCOUNT_TYPE_LABEL, VERIFICATION_BUCKET, missingLabel, type AccountType } from "@/lib/account-verification";

type Application = Database["public"]["Tables"]["account_applications"]["Row"];
type HistoryEvent = Database["public"]["Tables"]["account_application_events"]["Row"];

export const Route = createFileRoute("/admin/applications")({
  head: () => ({
    meta: [
      { title: "Account Applications — Tunevio Control Center" },
      { name: "description", content: "Review DJ, Live Host, Record Label and Music Artist applications." },
      { name: "robots", content: "noindex" },
      { property: "og:title", content: "Account Applications — Tunevio Control Center" },
      { property: "og:description", content: "Review DJ, Live Host, Record Label and Music Artist applications." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" }],
  }),
  component: ApplicationsPage,
});

const STATUSES = ["pending_review", "in_review", "info_requested", "approved", "rejected", "suspended"] as const;
const STATUS_LABEL: Record<string, string> = {
  pending_review: "Submitted", in_review: "In review", info_requested: "Info requested", approved: "Approved", rejected: "Rejected", suspended: "Suspended",
};
const TYPES = ["all", "host", "dj", "label", "artist", "listener"] as const;
const label = (s: string) => s.replace(/_/g, " ");
const typeLabel = (t: string) => ACCOUNT_TYPE_LABEL[t as AccountType] ?? t;

function ApplicationsPage() {
  const auth = useAuth();
  const navigate = useNavigate();
  const isAdmin = auth.roles.includes("admin");
  const [status, setStatus] = useState<(typeof STATUSES)[number]>("pending_review");
  const [type, setType] = useState<(typeof TYPES)[number]>("all");
  const [rows, setRows] = useState<Application[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!auth.loading && !auth.rolesLoading && !isAdmin) navigate({ to: "/access-denied" });
  }, [auth.loading, auth.rolesLoading, isAdmin, navigate]);

  const load = async () => {
    setLoading(true);
    let query = supabase.from("account_applications").select("*").eq("status", status);
    // Listener rows are identity records, not applications; show them only when asked for.
    query = type === "all" ? query.neq("account_type", "listener") : query.eq("account_type", type);
    const { data, error } = await query.order("created_at", { ascending: false }).limit(200);
    if (error) toast.error("Could not load applications");
    setRows(data ?? []);
    setLoading(false);
  };
  useEffect(() => { if (isAdmin) void load(); }, [isAdmin, status, type]);

  if (auth.loading || !isAdmin) return null;

  return (
    <main className="min-h-screen bg-background text-foreground">
      <div className="mx-auto max-w-5xl px-4 py-8 sm:px-6">
        <Link to="/admin" className="inline-flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground">
          <ArrowLeft className="h-4 w-4" /> Control Center
        </Link>
        <h1 className="mt-4 flex items-center gap-3 text-2xl font-bold sm:text-3xl">
          <ClipboardCheck className="h-7 w-7 text-primary" /> Account Applications
        </h1>
        <p className="mt-1 text-sm text-muted-foreground">Hosts, DJs and record labels need approval before their tools unlock. Every decision is saved to the audit log.</p>

        <div className="mt-6 flex flex-wrap gap-2" role="group" aria-label="Filter by status">
          {STATUSES.map((s) => (
            <button key={s} onClick={() => setStatus(s)} aria-pressed={status === s}
              className={`rounded-lg px-3 py-1.5 text-xs font-medium ${status === s ? "bg-primary text-primary-foreground" : "bg-muted text-muted-foreground hover:bg-muted/70"}`}>
              {STATUS_LABEL[s]}
            </button>
          ))}
        </div>
        <label className="mt-3 flex items-center gap-2 text-xs text-muted-foreground">Account type
          <select value={type} onChange={(e) => setType(e.target.value as (typeof TYPES)[number])} className="rounded-md border border-border bg-background px-2 py-1.5 text-base text-foreground sm:text-sm">
            {TYPES.map((t) => <option key={t} value={t}>{t === "all" ? "All applications" : typeLabel(t)}</option>)}
          </select>
        </label>

        <div className="mt-6 flex flex-col gap-4">
          {loading && <p className="text-sm text-muted-foreground">Loading…</p>}
          {!loading && rows.length === 0 && <p className="text-sm text-muted-foreground">No applications here.</p>}
          {rows.map((r) => <ApplicationRow key={r.id} row={r} onChanged={load} />)}
        </div>
      </div>
    </main>
  );
}

function ApplicationRow({ row: r, onChanged }: { row: Application; onChanged: () => Promise<void> }) {
  const details = (r.details ?? {}) as Record<string, string>;
  const [message, setMessage] = useState("");
  const [internal, setInternal] = useState("");
  const [busy, setBusy] = useState(false);
  const [files, setFiles] = useState<string[] | null>(null);
  const [history, setHistory] = useState<HistoryEvent[] | null>(null);
  const folder = `${r.user_id}/${r.account_type}`;

  useEffect(() => {
    void supabase.storage.from(VERIFICATION_BUCKET).list(folder, { limit: 50 }).then(({ data }) => setFiles((data ?? []).map((f) => f.name)));
  }, [folder]);

  const decide = async (decision: string) => {
    if (decision === "suspended" && !confirm("Suspend this account's professional access?")) return;
    setBusy(true);
    const { error } = await supabase.rpc("decide_account_application", { _id: r.id, _decision: decision, _message: message, _internal_note: internal });
    setBusy(false);
    if (error) return toast.error(error.message.startsWith("This application is incomplete: ")
      ? `Incomplete: ${error.message.slice(32).split(", ").map(missingLabel).join(", ")}` : error.message);
    toast.success(`Application ${label(decision)}`);
    await onChanged();
  };
  const openFile = async (name: string) => {
    const { data, error } = await supabase.storage.from(VERIFICATION_BUCKET).createSignedUrl(`${folder}/${name}`, 60);
    if (error || !data) return toast.error("Could not open the document");
    window.open(data.signedUrl, "_blank", "noopener,noreferrer");
  };
  const loadHistory = async () => {
    const { data, error } = await supabase.from("account_application_events").select("*").eq("application_id", r.id).order("created_at", { ascending: false }).limit(100);
    if (error) return toast.error("Could not load the history");
    setHistory(data ?? []);
  };
  const action = (decision: string, text: string, tone = "bg-muted") => (
    <button disabled={busy} onClick={() => decide(decision)} className={`rounded-md px-3 py-1.5 text-xs font-semibold disabled:opacity-50 ${tone}`}>{text}</button>
  );

  return (
    <article className="rounded-xl border border-border bg-card p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="font-semibold">{[r.legal_first_name, r.legal_last_name].filter(Boolean).join(" ") || "No legal name"} · <span className="text-primary">{typeLabel(r.account_type)}</span></h2>
        <span className="text-xs text-muted-foreground">Submitted {new Date(r.created_at).toLocaleString()}</span>
      </div>
      <dl className="mt-3 grid grid-cols-1 gap-x-6 gap-y-1 text-sm sm:grid-cols-2">
        <div><dt className="inline text-muted-foreground">Born: </dt><dd className="inline">{r.date_of_birth ?? "—"}</dd></div>
        <div><dt className="inline text-muted-foreground">Location: </dt><dd className="inline">{[r.state_province, r.country].filter(Boolean).join(", ") || "—"}</dd></div>
        {Object.entries(details).map(([k, v]) => (
          <div key={k}><dt className="inline capitalize text-muted-foreground">{label(k)}: </dt><dd className="inline break-words">{v}</dd></div>
        ))}
      </dl>
      <Link to="/artist/$id" params={{ id: r.user_id }} className="mt-2 inline-block text-xs text-primary underline">View profile</Link>

      <div className="mt-3 text-sm">
        <p className="font-medium">Documents</p>
        {files === null && <p className="text-xs text-muted-foreground">Loading…</p>}
        {files?.length === 0 && <p className="text-xs text-muted-foreground">None uploaded.</p>}
        <ul className="mt-1 space-y-1">
          {files?.map((name) => (
            <li key={name}><button onClick={() => openFile(name)} className="inline-flex items-center gap-2 break-all text-left text-xs text-primary underline"><FileText className="h-4 w-4 shrink-0" />{name.replace(/^\d+-/, "")}</button></li>
          ))}
        </ul>
      </div>

      {r.review_note && <p className="mt-3 text-xs text-muted-foreground">Last message to applicant: {r.review_note}</p>}
      {r.reviewed_at && <p className="mt-1 text-xs text-muted-foreground">Last decision {new Date(r.reviewed_at).toLocaleString()}</p>}
      <label className="mt-3 block text-xs text-muted-foreground">Message to the applicant (required to reject, request information or suspend)
        <textarea value={message} onChange={(e) => setMessage(e.target.value)} className="mt-1 w-full rounded-md border border-border bg-background p-2 text-base text-foreground sm:text-sm" rows={2} maxLength={1000} />
      </label>
      <label className="mt-2 block text-xs text-muted-foreground">Internal note (admins only)
        <textarea value={internal} onChange={(e) => setInternal(e.target.value)} className="mt-1 w-full rounded-md border border-border bg-background p-2 text-base text-foreground sm:text-sm" rows={2} maxLength={2000} />
      </label>
      <div className="mt-2 flex flex-wrap gap-2">
        {r.status === "pending_review" && action("in_review", "Start review")}
        {r.status !== "approved" && action("approved", r.status === "suspended" ? "Restore access" : "Approve", "bg-primary text-primary-foreground")}
        {!["approved", "suspended"].includes(r.status) && action("info_requested", "Request info")}
        {r.status !== "rejected" && r.status !== "suspended" && action("rejected", r.status === "approved" ? "Revoke" : "Reject", "bg-destructive text-destructive-foreground")}
        {r.status !== "suspended" && action("suspended", "Suspend", "bg-destructive text-destructive-foreground")}
        <button onClick={() => (history ? setHistory(null) : void loadHistory())} className="rounded-md border border-border px-3 py-1.5 text-xs font-semibold">{history ? "Hide history" : "View history"}</button>
      </div>
      {history && <ol className="mt-3 space-y-2 border-t border-border pt-3 text-xs">
        {history.length === 0 && <li className="text-muted-foreground">No history recorded.</li>}
        {history.map((e) => (
          <li key={e.id}>
            <span className="font-medium capitalize">{label(e.action)}</span> <span className="text-muted-foreground">· {new Date(e.created_at).toLocaleString()} · {e.actor_id === r.user_id ? "applicant" : "administrator"}</span>
            {e.message && <p className="text-muted-foreground">To applicant: {e.message}</p>}
            {e.internal_note && <p className="text-muted-foreground">Internal: {e.internal_note}</p>}
          </li>
        ))}
      </ol>}
    </article>
  );
}
