import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { ArrowLeft, ClipboardCheck } from "lucide-react";
import { toast } from "sonner";
import { useAuth } from "@/lib/auth-context";
import { supabase } from "@/integrations/supabase/client";
import type { Database } from "@/integrations/supabase/types";

type Application = Database["public"]["Tables"]["account_applications"]["Row"];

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

const STATUSES = ["pending_review", "info_requested", "approved", "rejected"] as const;
const TYPE_LABEL: Record<string, string> = { artist: "Music Artist", dj: "DJ", host: "Live Host", label: "Record Label" };
const label = (s: string) => s.replace(/_/g, " ");

function ApplicationsPage() {
  const auth = useAuth();
  const navigate = useNavigate();
  const isAdmin = auth.roles.includes("admin");
  const [status, setStatus] = useState<(typeof STATUSES)[number]>("pending_review");
  const [rows, setRows] = useState<Application[]>([]);
  const [loading, setLoading] = useState(true);
  const [notes, setNotes] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState<string | null>(null);

  useEffect(() => {
    if (!auth.loading && !auth.rolesLoading && !isAdmin) navigate({ to: "/access-denied" });
  }, [auth.loading, auth.rolesLoading, isAdmin, navigate]);

  const load = async () => {
    setLoading(true);
    const { data, error } = await supabase.from("account_applications").select("*").eq("status", status).order("created_at", { ascending: false }).limit(200);
    if (error) toast.error("Could not load applications");
    setRows(data ?? []);
    setLoading(false);
  };
  useEffect(() => { if (isAdmin) void load(); }, [isAdmin, status]);

  const decide = async (id: string, decision: string) => {
    setBusy(id);
    const { error } = await supabase.rpc("review_account_application", { _id: id, _decision: decision, _note: notes[id] ?? "" });
    setBusy(null);
    if (error) return toast.error(error.message);
    toast.success(`Application ${label(decision)}`);
    void load();
  };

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
        <p className="mt-1 text-sm text-muted-foreground">Private details from DJ, Live Host, Record Label and Music Artist sign-ups.</p>

        <div className="mt-6 flex flex-wrap gap-2">
          {STATUSES.map((s) => (
            <button key={s} onClick={() => setStatus(s)}
              className={`rounded-lg px-3 py-1.5 text-xs font-medium capitalize ${status === s ? "bg-primary text-primary-foreground" : "bg-muted text-muted-foreground hover:bg-muted/70"}`}>
              {label(s)}
            </button>
          ))}
        </div>

        <div className="mt-6 flex flex-col gap-4">
          {loading && <p className="text-sm text-muted-foreground">Loading…</p>}
          {!loading && rows.length === 0 && <p className="text-sm text-muted-foreground">No applications here.</p>}
          {rows.map((r) => {
            const details = (r.details ?? {}) as Record<string, string>;
            return (
              <article key={r.id} className="rounded-xl border border-border bg-card p-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h2 className="font-semibold">{[r.legal_first_name, r.legal_last_name].filter(Boolean).join(" ") || "No legal name"} · <span className="text-primary">{TYPE_LABEL[r.account_type] ?? r.account_type}</span></h2>
                  <span className="text-xs text-muted-foreground">{new Date(r.created_at).toLocaleString()}</span>
                </div>
                <dl className="mt-3 grid grid-cols-1 gap-x-6 gap-y-1 text-sm sm:grid-cols-2">
                  <div><dt className="inline text-muted-foreground">Born: </dt><dd className="inline">{r.date_of_birth ?? "—"}</dd></div>
                  <div><dt className="inline text-muted-foreground">Location: </dt><dd className="inline">{[r.state_province, r.country].filter(Boolean).join(", ") || "—"}</dd></div>
                  {Object.entries(details).map(([k, v]) => (
                    <div key={k}><dt className="inline capitalize text-muted-foreground">{label(k)}: </dt><dd className="inline break-words">{v}</dd></div>
                  ))}
                </dl>
                <Link to="/artist/$id" params={{ id: r.user_id }} className="mt-2 inline-block text-xs text-primary underline">View profile</Link>
                {r.review_note && <p className="mt-2 text-xs text-muted-foreground">Last note: {r.review_note}</p>}
                <textarea placeholder="Note to keep with the decision (optional)" value={notes[r.id] ?? ""} onChange={(e) => setNotes((n) => ({ ...n, [r.id]: e.target.value }))}
                  className="mt-3 w-full rounded-md border border-border bg-background p-2 text-base sm:text-sm" rows={2} maxLength={1000} />
                <div className="mt-2 flex flex-wrap gap-2">
                  <button disabled={busy === r.id} onClick={() => decide(r.id, "approved")} className="rounded-md bg-primary px-3 py-1.5 text-xs font-semibold text-primary-foreground disabled:opacity-50">Approve</button>
                  <button disabled={busy === r.id} onClick={() => decide(r.id, "info_requested")} className="rounded-md bg-muted px-3 py-1.5 text-xs font-semibold disabled:opacity-50">Request info</button>
                  <button disabled={busy === r.id} onClick={() => decide(r.id, "rejected")} className="rounded-md bg-destructive px-3 py-1.5 text-xs font-semibold text-destructive-foreground disabled:opacity-50">Reject</button>
                </div>
              </article>
            );
          })}
        </div>
      </div>
    </main>
  );
}
