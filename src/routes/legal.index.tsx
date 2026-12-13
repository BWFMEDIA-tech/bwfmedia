import { createFileRoute, Link } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useEffect, useMemo, useState } from "react";
import { ArrowUpRight, FileText, Search } from "lucide-react";
import { SiteFooter } from "@/components/site/SiteFooter";
import { useAuth } from "@/lib/auth-context";
import { LEGAL_CATEGORIES, type LegalDocSummary } from "@/lib/legal";
import { getMyLegalStatus, listLegalDocuments, type MyLegalStatus } from "@/lib/legal.functions";

const DESCRIPTION = "Tunevio policies and agreements for listeners, artists, hosts and labels: terms, privacy, royalties, streaming, live rooms and copyright.";

export const Route = createFileRoute("/legal/")({
  head: () => ({
    meta: [
      { title: "Legal Center — Tunevio" },
      { name: "description", content: DESCRIPTION },
      { property: "og:title", content: "Legal Center — Tunevio" },
      { property: "og:description", content: DESCRIPTION },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  loader: () => listLegalDocuments(),
  component: LegalCenterPage,
  errorComponent: () => (
    <main className="mx-auto max-w-3xl px-6 py-24 text-center text-foreground/70">
      The Legal Center could not be loaded. Please try again in a moment.
    </main>
  ),
});

export function LegalDocLink({ doc, children, className }: { doc: Pick<LegalDocSummary, "slug" | "external_path">; children: React.ReactNode; className?: string }) {
  // Existing policies keep their original addresses.
  return doc.external_path
    ? <a href={doc.external_path} className={className}>{children}</a>
    : <Link to="/legal/$slug" params={{ slug: doc.slug }} className={className}>{children}</Link>;
}

function LegalCenterPage() {
  const docs = Route.useLoaderData();
  const auth = useAuth();
  const loadStatus = useServerFn(getMyLegalStatus);
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState<string>("all");
  const [pending, setPending] = useState<MyLegalStatus[]>([]);

  useEffect(() => {
    if (!auth.user) return;
    loadStatus()
      .then((rows) => setPending(rows.filter((r) => r.requires_acceptance && (r.accepted_version ?? 0) < r.current_version)))
      .catch(() => setPending([]));
  }, [auth.user?.id]);

  const groups = useMemo(() => {
    const q = query.trim().toLowerCase();
    const visible = docs.filter((d) =>
      (category === "all" || d.category === category) &&
      (!q || d.title.toLowerCase().includes(q) || d.summary.toLowerCase().includes(q)));
    return LEGAL_CATEGORIES.map((c) => ({ ...c, docs: visible.filter((d) => d.category === c.id) })).filter((g) => g.docs.length);
  }, [docs, query, category]);

  return (
    <div className="min-h-screen bg-background text-foreground">
      <main className="mx-auto max-w-5xl px-5 pb-20 pt-10 md:px-10">
        <p className="text-xs font-semibold uppercase tracking-[0.3em] text-primary">Tunevio</p>
        <h1 className="mt-3 text-4xl font-bold tracking-tight md:text-5xl">Legal Center</h1>
        <p className="mt-3 max-w-2xl text-foreground/65">
          The policies and agreements that apply when you listen, create, host or run a label on Tunevio.
        </p>

        {pending.length > 0 && (
          <section className="mt-8 rounded-2xl border border-primary/40 bg-primary/10 p-5">
            <h2 className="font-semibold">Agreements waiting for you</h2>
            <ul className="mt-3 space-y-2 text-sm">
              {pending.map((p) => (
                <li key={p.slug}>
                  <Link to="/legal/$slug" params={{ slug: p.slug }} className="text-primary underline underline-offset-4">
                    {p.title}
                  </Link>
                  <span className="text-foreground/60"> {p.accepted_version ? "was updated and needs your acceptance again." : "needs your acceptance."}</span>
                </li>
              ))}
            </ul>
          </section>
        )}

        <div className="mt-8 flex flex-col gap-3">
          <label className="relative flex-1">
            <span className="sr-only">Search legal documents</span>
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-foreground/40" />
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search policies"
              className="h-11 w-full rounded-xl border border-border bg-card pl-10 pr-3 text-base outline-none focus:border-primary"
            />
          </label>
          <div className="flex gap-2 overflow-x-auto pb-1">
            {[{ id: "all", label: "All" }, ...LEGAL_CATEGORIES].map((c) => (
              <button
                key={c.id}
                type="button"
                onClick={() => setCategory(c.id)}
                aria-pressed={category === c.id}
                className={`shrink-0 rounded-full border px-3.5 py-2 text-xs font-medium transition-colors ${
                  category === c.id ? "border-primary bg-primary text-primary-foreground" : "border-border text-foreground/70 hover:border-primary/60"}`}
              >
                {c.label}
              </button>
            ))}
          </div>
        </div>

        {groups.length === 0 && <p className="mt-12 text-center text-foreground/60">No documents match your search.</p>}

        {groups.map((group) => (
          <section key={group.id} className="mt-10">
            <h2 className="text-xs font-semibold uppercase tracking-[0.25em] text-foreground/50">{group.label}</h2>
            <div className="mt-4 grid gap-3 sm:grid-cols-2">
              {group.docs.map((doc) => (
                <LegalDocLink key={doc.slug} doc={doc}
                  className="group flex items-start gap-3 rounded-2xl border border-border bg-card p-4 transition-colors hover:border-primary/60">
                  <FileText className="mt-0.5 h-5 w-5 shrink-0 text-primary" />
                  <span className="min-w-0 flex-1">
                    <span className="block font-semibold">{doc.title}</span>
                    <span className="mt-1 block text-sm text-foreground/60">{doc.summary}</span>
                  </span>
                  <ArrowUpRight className="h-4 w-4 shrink-0 text-foreground/30 group-hover:text-primary" />
                </LegalDocLink>
              ))}
            </div>
          </section>
        ))}
      </main>
      <SiteFooter />
    </div>
  );
}
