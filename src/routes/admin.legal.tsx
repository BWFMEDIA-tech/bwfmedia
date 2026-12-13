import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useCallback, useEffect, useMemo, useState } from "react";
import { ExternalLink, Plus, Scale } from "lucide-react";
import { toast } from "sonner";
import { LegalMarkdown } from "@/components/legal/LegalMarkdown";
import { useAuth } from "@/lib/auth-context";
import { LEGAL_CATEGORIES, findLegalFlags, formatLegalDate, headingId, parseLegalBody, type LegalCategoryId } from "@/lib/legal";
import {
  adminGetLegalDocument, adminListLegalDocuments, adminSaveLegalDraft, adminSetLegalPublished,
  type AdminLegalDetail, type AdminLegalRow,
} from "@/lib/legal.functions";

export const Route = createFileRoute("/admin/legal")({
  head: () => ({
    meta: [
      { title: "Legal Documents — Tunevio Control Center" },
      { name: "description", content: "Draft, review and publish Tunevio legal documents and review acceptance records." },
      { name: "robots", content: "noindex" },
      { property: "og:title", content: "Legal Documents — Tunevio Control Center" },
      { property: "og:description", content: "Draft, review and publish Tunevio legal documents and review acceptance records." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: AdminLegalPage,
});

type Form = {
  slug: string; title: string; category: LegalCategoryId; summary: string; body: string;
  effectiveDate: string; changeNote: string; requiresAcceptance: boolean; reviewNotes: string;
};
const EMPTY: Form = { slug: "", title: "", category: "general", summary: "", body: "", effectiveDate: "", changeNote: "", requiresAcceptance: false, reviewNotes: "" };
const field = "w-full rounded-lg border border-border bg-background px-3 py-2 text-base outline-none focus:border-primary";

function AdminLegalPage() {
  const auth = useAuth();
  const navigate = useNavigate();
  const isAdmin = auth.roles.includes("admin");
  const list = useServerFn(adminListLegalDocuments);
  const get = useServerFn(adminGetLegalDocument);
  const save = useServerFn(adminSaveLegalDraft);
  const setPublished = useServerFn(adminSetLegalPublished);

  const [rows, setRows] = useState<AdminLegalRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [detail, setDetail] = useState<AdminLegalDetail | null>(null);
  const [form, setForm] = useState<Form | null>(null);
  const [isNew, setIsNew] = useState(false);
  const [tab, setTab] = useState<"edit" | "preview" | "records">("edit");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!auth.loading && !auth.rolesLoading && !isAdmin) navigate({ to: "/access-denied" });
  }, [auth.loading, auth.rolesLoading, isAdmin, navigate]);

  const reload = useCallback(async () => {
    try { setRows(await list()); } catch (e: any) { toast.error(e?.message ?? "Could not load legal documents"); } finally { setLoading(false); }
  }, [list]);
  useEffect(() => { if (isAdmin) void reload(); }, [isAdmin, reload]);

  async function open(slug: string) {
    setBusy(true);
    try {
      const d = await get({ data: { slug } });
      if (!d) return;
      const latest = d.versions[0];
      setDetail(d);
      setIsNew(false);
      setTab("edit");
      setForm({
        slug: d.slug, title: latest?.title ?? d.title, category: d.category, summary: d.summary, body: latest?.body ?? "",
        effectiveDate: latest?.effective_date ?? "", changeNote: latest?.published_at ? "" : latest?.change_note ?? "",
        requiresAcceptance: d.requires_acceptance, reviewNotes: d.review_notes,
      });
    } catch (e: any) { toast.error(e?.message ?? "Could not open the document"); } finally { setBusy(false); }
  }

  async function onSave(): Promise<boolean> {
    if (!form) return false;
    const slug = isNew ? headingId(form.slug || form.title) : form.slug;
    setBusy(true);
    try {
      await save({ data: { ...form, slug, effectiveDate: form.effectiveDate || null } });
      toast.success("Draft saved. It is not public until you publish it.");
      await reload();
      await open(slug);
      return true;
    } catch (e: any) { toast.error(e?.message ?? "Could not save"); return false; } finally { setBusy(false); }
  }

  async function onPublish(published: boolean) {
    if (!form || !detail) return;
    if (published) {
      const flags = findLegalFlags(form.body).length;
      const warn = flags ? `This document still has ${flags} open review item${flags === 1 ? "" : "s"}. ` : "";
      if (!window.confirm(`${warn}Publish "${form.title}" for everyone to read?`)) return;
      if (!detail.external_path && !(await onSave())) return;
    } else if (!window.confirm(`Take "${form.title}" off the public Legal Center?`)) return;
    setBusy(true);
    try {
      await setPublished({ data: { slug: detail.slug, published } });
      toast.success(published ? "Published." : "Unpublished.");
      await reload();
      await open(detail.slug);
    } catch (e: any) { toast.error(e?.message ?? "Could not update"); } finally { setBusy(false); }
  }

  const previewBlocks = useMemo(() => parseLegalBody(form?.body ?? ""), [form?.body]);
  const flags = useMemo(() => findLegalFlags(form?.body ?? ""), [form?.body]);
  if (auth.loading || !isAdmin) return null;

  const latest = detail?.versions[0];
  const hasUnpublishedDraft = !!latest && !latest.published_at;
  const external = !!detail?.external_path;

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 text-foreground md:px-8">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="flex items-center gap-3 text-3xl font-bold"><Scale className="h-7 w-7 text-primary" /> Legal Documents</h1>
          <p className="mt-1 text-sm text-foreground/60">Drafts stay private until you publish them. Nothing here is binding on members until published.</p>
        </div>
        <button type="button" onClick={() => { setDetail(null); setIsNew(true); setTab("edit"); setForm({ ...EMPTY }); }}
          className="inline-flex items-center gap-2 rounded-full bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground">
          <Plus className="h-4 w-4" /> New document
        </button>
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-[minmax(0,22rem)_minmax(0,1fr)]">
        <aside className="space-y-5">
          {loading && <p className="text-sm text-foreground/60">Loading…</p>}
          {LEGAL_CATEGORIES.map((c) => {
            const docs = rows.filter((r) => r.category === c.id);
            if (!docs.length) return null;
            return (
              <div key={c.id}>
                <h2 className="text-[11px] font-semibold uppercase tracking-[0.22em] text-foreground/45">{c.label}</h2>
                <ul className="mt-2 space-y-1.5">
                  {docs.map((d) => (
                    <li key={d.slug}>
                      <button type="button" onClick={() => open(d.slug)}
                        className={`w-full rounded-xl border px-3 py-2.5 text-left transition-colors ${form?.slug === d.slug && !isNew ? "border-primary bg-primary/10" : "border-border bg-card hover:border-primary/50"}`}>
                        <span className="flex items-center justify-between gap-2">
                          <span className="truncate text-sm font-medium">{d.title}</span>
                          <span className={`shrink-0 rounded-full px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider ${d.published_version ? "bg-primary/20 text-primary" : "bg-foreground/10 text-foreground/60"}`}>
                            {d.published_version ? "Published" : "Draft"}
                          </span>
                        </span>
                        <span className="mt-1 block text-xs text-foreground/50">
                          v{d.latest_version ?? 1}
                          {d.published_version && d.latest_version && d.latest_version > d.published_version ? " · unpublished changes" : ""}
                          {` · ${d.accepted_current} accepted`}
                          {d.needs_reaccept ? ` · ${d.needs_reaccept} need to accept again` : ""}
                        </span>
                      </button>
                    </li>
                  ))}
                </ul>
              </div>
            );
          })}
        </aside>

        <section className="min-w-0 rounded-2xl border border-border bg-card p-5">
          {!form ? (
            <p className="py-16 text-center text-sm text-foreground/55">Choose a document to review, or start a new one.</p>
          ) : (
            <>
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex gap-1 rounded-full border border-border p-1 text-sm">
                  {(["edit", "preview", "records"] as const).map((t) => (
                    <button key={t} type="button" onClick={() => setTab(t)}
                      className={`rounded-full px-3.5 py-1.5 capitalize ${tab === t ? "bg-primary text-primary-foreground" : "text-foreground/65"}`}>
                      {t === "records" ? "Acceptance records" : t}
                    </button>
                  ))}
                </div>
                <div className="flex flex-wrap gap-2">
                  {!external && <button type="button" disabled={busy} onClick={() => void onSave()} className="rounded-full border border-border px-4 py-2 text-sm font-medium hover:border-primary/60 disabled:opacity-50">Save draft</button>}
                  {!isNew && (!detail?.published_version || hasUnpublishedDraft) && (
                    <button type="button" disabled={busy} onClick={() => void onPublish(true)} className="rounded-full bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground disabled:opacity-50">
                      {detail?.published_version ? "Publish changes" : "Publish"}
                    </button>
                  )}
                  {!isNew && detail?.published_version && (
                    <button type="button" disabled={busy} onClick={() => void onPublish(false)} className="rounded-full border border-border px-4 py-2 text-sm font-medium disabled:opacity-50">Unpublish</button>
                  )}
                </div>
              </div>

              {tab === "edit" && (
                <div className="mt-5 space-y-4">
                  {external && (
                    <p className="rounded-xl border border-border bg-background p-3 text-sm text-foreground/70">
                      This is one of the original policies. Its text lives on its existing page and is not edited here.{" "}
                      <a href={detail!.external_path!} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-primary underline underline-offset-4">Open page <ExternalLink className="h-3.5 w-3.5" /></a>
                    </p>
                  )}
                  {form.reviewNotes && (
                    <div className="rounded-xl border border-primary/40 bg-primary/10 p-3 text-sm">
                      <p className="font-semibold">Before publishing</p>
                      <p className="mt-1 text-foreground/75">{form.reviewNotes}</p>
                    </div>
                  )}
                  {flags.length > 0 && <p className="text-sm text-foreground/70">{flags.length} open review item{flags.length === 1 ? "" : "s"} highlighted in the text.</p>}
                  <div className="grid gap-4 sm:grid-cols-2">
                    <label className="text-sm">Title<input className={`${field} mt-1`} value={form.title} disabled={external} onChange={(e) => setForm({ ...form, title: e.target.value })} /></label>
                    <label className="text-sm">Section
                      <select className={`${field} mt-1`} value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value as LegalCategoryId })}>
                        {LEGAL_CATEGORIES.map((c) => <option key={c.id} value={c.id}>{c.label}</option>)}
                      </select>
                    </label>
                    {isNew && <label className="text-sm">Web address name<input className={`${field} mt-1`} placeholder="for example: prize-rules" value={form.slug} onChange={(e) => setForm({ ...form, slug: e.target.value })} /></label>}
                    {!external && <label className="text-sm">Effective date<input type="date" className={`${field} mt-1`} value={form.effectiveDate} onChange={(e) => setForm({ ...form, effectiveDate: e.target.value })} /></label>}
                  </div>
                  <label className="block text-sm">Short description<input className={`${field} mt-1`} value={form.summary} onChange={(e) => setForm({ ...form, summary: e.target.value })} /></label>
                  {!external && (
                    <>
                      <label className="block text-sm">Document text
                        <span className="ml-2 text-xs text-foreground/50">Start a section with "## ", a list item with "- ".</span>
                        <textarea className={`${field} mt-1 min-h-[26rem] font-mono text-sm leading-relaxed`} value={form.body} onChange={(e) => setForm({ ...form, body: e.target.value })} />
                      </label>
                      <label className="block text-sm">What changed in this version<input className={`${field} mt-1`} value={form.changeNote} onChange={(e) => setForm({ ...form, changeNote: e.target.value })} /></label>
                    </>
                  )}
                  <label className="flex items-start gap-3 text-sm">
                    <input type="checkbox" className="mt-0.5 h-5 w-5 accent-[var(--primary)]" checked={form.requiresAcceptance} onChange={(e) => setForm({ ...form, requiresAcceptance: e.target.checked })} />
                    <span>Ask members to accept this document once it is published<span className="block text-xs text-foreground/50">Members are asked again whenever a new version is published.</span></span>
                  </label>
                  <label className="block text-sm">Private review notes (administrators only)
                    <textarea className={`${field} mt-1 min-h-24`} value={form.reviewNotes} onChange={(e) => setForm({ ...form, reviewNotes: e.target.value })} />
                  </label>
                  {external && <button type="button" disabled={busy} onClick={() => void onSave()} className="rounded-full border border-border px-4 py-2 text-sm font-medium disabled:opacity-50">Save settings</button>}
                  {detail && detail.versions.length > 0 && (
                    <div className="border-t border-border pt-4">
                      <h3 className="text-xs font-semibold uppercase tracking-[0.22em] text-foreground/45">Version history</h3>
                      <ul className="mt-2 space-y-1 text-sm text-foreground/70">
                        {detail.versions.map((v) => (
                          <li key={v.version}>
                            Version {v.version} · {v.published_at ? `published ${formatLegalDate(v.published_at)}` : "draft"} · effective {formatLegalDate(v.effective_date)}
                            {v.change_note ? ` · ${v.change_note}` : ""}
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}
                </div>
              )}

              {tab === "preview" && (
                <div className="mt-6">
                  <h2 className="text-2xl font-bold">{form.title || "Untitled"}</h2>
                  <p className="mt-1 text-xs uppercase tracking-[0.18em] text-foreground/50">Effective {formatLegalDate(form.effectiveDate)}</p>
                  <div className="mt-4">{external ? <p className="text-sm text-foreground/60">Open the existing page to read this policy.</p> : <LegalMarkdown blocks={previewBlocks} />}</div>
                </div>
              )}

              {tab === "records" && (
                <div className="mt-5 overflow-x-auto">
                  {!detail?.acceptances.length ? (
                    <p className="py-10 text-center text-sm text-foreground/55">No member has accepted this document yet.</p>
                  ) : (
                    <table className="w-full min-w-[32rem] text-left text-sm">
                      <thead className="text-xs uppercase tracking-wider text-foreground/45">
                        <tr><th className="py-2 pr-4">Member</th><th className="py-2 pr-4">Version</th><th className="py-2 pr-4">How</th><th className="py-2 pr-4">When</th><th className="py-2">Status</th></tr>
                      </thead>
                      <tbody>
                        {detail.acceptances.map((a) => (
                          <tr key={`${a.user_id}-${a.version}`} className="border-t border-border">
                            <td className="py-2 pr-4">{a.name}<span className="block text-xs text-foreground/40">{a.user_id}</span></td>
                            <td className="py-2 pr-4">{a.version}</td>
                            <td className="py-2 pr-4 capitalize">{a.method}</td>
                            <td className="py-2 pr-4 whitespace-nowrap">{new Date(a.accepted_at).toLocaleString()}</td>
                            <td className="py-2">{a.current ? "Current" : "Needs to accept again"}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  )}
                </div>
              )}
            </>
          )}
        </section>
      </div>
    </div>
  );
}
