import { createFileRoute, Link, notFound, redirect } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useEffect, useMemo, useState } from "react";
import { ArrowLeft, Check, Printer } from "lucide-react";
import { toast } from "sonner";
import { LegalMarkdown } from "@/components/legal/LegalMarkdown";
import { SiteFooter } from "@/components/site/SiteFooter";
import { useAuth } from "@/lib/auth-context";
import { formatLegalDate, parseLegalBody } from "@/lib/legal";
import { acceptLegalDocument, getLegalDocument, getMyLegalStatus } from "@/lib/legal.functions";

export const Route = createFileRoute("/legal/$slug")({
  loader: async ({ params }) => {
    const doc = await getLegalDocument({ data: { slug: params.slug } }).catch(() => null);
    if (!doc) throw notFound();
    if (doc.external_path) throw redirect({ href: doc.external_path });
    return doc;
  },
  head: ({ loaderData }) => {
    const title = loaderData ? `${loaderData.title} — Tunevio` : "Document unavailable — Tunevio";
    const description = loaderData?.summary || "Tunevio legal document.";
    return {
      meta: [
        { title },
        { name: "description", content: description },
        { property: "og:title", content: title },
        { property: "og:description", content: description },
        { property: "og:type", content: "article" },
        { name: "twitter:card", content: "summary" },
        ...(loaderData ? [] : [{ name: "robots", content: "noindex" }]),
      ],
    };
  },
  component: LegalDocumentPage,
  notFoundComponent: () => (
    <main className="mx-auto max-w-3xl px-6 py-24 text-center">
      <h1 className="text-2xl font-semibold">This document is not available</h1>
      <p className="mt-3 text-foreground/60">It may not be published yet.</p>
      <Link to="/legal" className="mt-6 inline-block text-primary underline underline-offset-4">Go to the Legal Center</Link>
    </main>
  ),
  errorComponent: () => (
    <main className="mx-auto max-w-3xl px-6 py-24 text-center text-foreground/70">This document could not be loaded.</main>
  ),
});

function LegalDocumentPage() {
  const doc = Route.useLoaderData();
  const auth = useAuth();
  const loadStatus = useServerFn(getMyLegalStatus);
  const accept = useServerFn(acceptLegalDocument);
  const blocks = useMemo(() => parseLegalBody(doc.body), [doc.body]);
  const toc = blocks.filter((b) => b.type === "heading" && b.level === 2);
  const [acceptedVersion, setAcceptedVersion] = useState<number | null>(null);
  const [agreed, setAgreed] = useState(false);
  const [saving, setSaving] = useState(false);
  const current = doc.published_version ?? 0;

  useEffect(() => {
    if (!auth.user) return;
    loadStatus()
      .then((rows) => setAcceptedVersion(rows.find((r) => r.slug === doc.slug)?.accepted_version ?? null))
      .catch(() => undefined);
  }, [auth.user?.id, doc.slug]);

  async function onAccept() {
    setSaving(true);
    try {
      const { version } = await accept({ data: { slug: doc.slug, method: "checkbox" } });
      setAcceptedVersion(version);
      toast.success("Your acceptance was recorded.");
    } catch (e: any) {
      toast.error(e?.message ?? "Could not record your acceptance.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="min-h-screen bg-background text-foreground">
      <main className="mx-auto max-w-3xl px-5 pb-20 pt-10 md:px-8">
        <Link to="/legal" className="inline-flex items-center gap-2 text-sm text-foreground/60 hover:text-foreground print:hidden">
          <ArrowLeft className="h-4 w-4" /> Legal Center
        </Link>
        <h1 className="mt-5 text-3xl font-bold tracking-tight md:text-4xl">{doc.title}</h1>
        <dl className="mt-4 flex flex-wrap gap-x-6 gap-y-1 text-xs uppercase tracking-[0.18em] text-foreground/50">
          <div><dt className="inline">Effective </dt><dd className="inline text-foreground/80">{formatLegalDate(doc.effective_date)}</dd></div>
          <div><dt className="inline">Last updated </dt><dd className="inline text-foreground/80">{formatLegalDate(doc.updated_at)}</dd></div>
          <div><dt className="inline">Version </dt><dd className="inline text-foreground/80">{current}</dd></div>
        </dl>
        <button type="button" onClick={() => window.print()}
          className="mt-5 inline-flex items-center gap-2 rounded-full border border-border px-4 py-2 text-sm hover:border-primary/60 print:hidden">
          <Printer className="h-4 w-4" /> Print or save as PDF
        </button>

        {toc.length > 0 && (
          <nav aria-label="Table of contents" className="mt-8 rounded-2xl border border-border bg-card p-5 print:hidden">
            <h2 className="text-xs font-semibold uppercase tracking-[0.25em] text-foreground/50">Contents</h2>
            <ol className="mt-3 grid gap-1.5 text-sm sm:grid-cols-2">
              {toc.map((h) => h.type === "heading" && (
                <li key={h.id}><a href={`#${h.id}`} className="text-foreground/75 hover:text-primary">{h.text}</a></li>
              ))}
            </ol>
          </nav>
        )}

        <article className="mt-8"><LegalMarkdown blocks={blocks} /></article>

        {doc.requires_acceptance && (
          <section className="mt-10 rounded-2xl border border-primary/40 bg-primary/5 p-5 print:hidden">
            {!auth.user ? (
              <p className="text-sm text-foreground/75">
                <Link to="/login" className="text-primary underline underline-offset-4">Sign in</Link> to accept this agreement.
              </p>
            ) : acceptedVersion === current ? (
              <p className="flex items-center gap-2 text-sm"><Check className="h-4 w-4 text-primary" /> You accepted version {current} of this agreement.</p>
            ) : (
              <>
                {acceptedVersion !== null && <p className="mb-3 text-sm text-foreground/75">This agreement changed since you accepted version {acceptedVersion}.</p>}
                <label className="flex items-start gap-3 text-sm">
                  <input type="checkbox" checked={agreed} onChange={(e) => setAgreed(e.target.checked)} className="mt-0.5 h-5 w-5 accent-[var(--primary)]" />
                  <span>I have read and agree to the {doc.title}, version {current}.</span>
                </label>
                <button type="button" disabled={!agreed || saving} onClick={onAccept}
                  className="mt-4 rounded-full bg-primary px-5 py-2.5 text-sm font-semibold text-primary-foreground disabled:opacity-50">
                  {saving ? "Saving…" : "Accept agreement"}
                </button>
              </>
            )}
          </section>
        )}

        {doc.history.length > 0 && (
          <section className="mt-12 border-t border-border pt-6">
            <h2 className="text-xs font-semibold uppercase tracking-[0.25em] text-foreground/50">Version history</h2>
            <ul className="mt-3 space-y-2 text-sm text-foreground/70">
              {doc.history.map((v) => (
                <li key={v.version}>
                  <span className="font-medium text-foreground">Version {v.version}</span>, effective {formatLegalDate(v.effective_date)}
                  {v.change_note ? `. ${v.change_note}` : ""}
                </li>
              ))}
            </ul>
          </section>
        )}
      </main>
      <div className="print:hidden"><SiteFooter /></div>
    </div>
  );
}
