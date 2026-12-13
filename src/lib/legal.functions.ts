// @auth-exempt: public readers use the anonymous client behind published-only policies; admin functions use requireAdmin.
import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { requireAdmin } from "@/lib/admin-guard";
import { CONSENT_METHODS, LEGAL_CATEGORIES, type LegalCategoryId, type LegalDocSummary } from "@/lib/legal";

const Slug = z.string().regex(/^[a-z0-9]+(-[a-z0-9]+)*$/).max(80);
const DOC_COLUMNS = "slug, title, category, summary, external_path, requires_acceptance, published_version, updated_at";

async function publicClient() {
  const { createClient } = await import("@supabase/supabase-js");
  return createClient(process.env["SUPABASE_URL"]!, process.env["SUPABASE_PUBLISHABLE_KEY"]!, {
    auth: { storage: undefined, persistSession: false, autoRefreshToken: false },
  });
}

export type PublicLegalVersion = { version: number; title: string; effective_date: string | null; change_note: string; published_at: string | null };
export type PublicLegalDocument = LegalDocSummary & { body: string; effective_date: string | null; history: PublicLegalVersion[] };

export const listLegalDocuments = createServerFn({ method: "GET" }).handler(async (): Promise<LegalDocSummary[]> => {
  const pub = await publicClient();
  const { data, error } = await pub.from("legal_documents").select(DOC_COLUMNS).order("sort_order").limit(200);
  if (error) throw new Error("Legal documents are unavailable right now.");
  return (data ?? []) as LegalDocSummary[];
});

export const getLegalDocument = createServerFn({ method: "GET" })
  .inputValidator((input: { slug: string }) => ({ slug: Slug.parse(input.slug) }))
  .handler(async ({ data }): Promise<PublicLegalDocument | null> => {
    const pub = await publicClient();
    const { data: doc } = await pub.from("legal_documents").select(DOC_COLUMNS).eq("slug", data.slug).maybeSingle();
    if (!doc) return null;
    const { data: versions } = await pub
      .from("legal_document_versions")
      .select("version, title, body, effective_date, change_note, published_at")
      .eq("document_slug", data.slug)
      .order("version", { ascending: false })
      .limit(50);
    const rows = (versions ?? []) as (PublicLegalVersion & { body: string })[];
    const current = rows.find((v) => v.version === (doc as LegalDocSummary).published_version);
    return {
      ...(doc as LegalDocSummary),
      body: current?.body ?? "",
      effective_date: current?.effective_date ?? null,
      history: rows.map(({ body: _body, ...rest }) => rest),
    };
  });

export type MyLegalStatus = { slug: string; title: string; current_version: number; requires_acceptance: boolean; accepted_version: number | null; accepted_at: string | null };

export const getMyLegalStatus = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }): Promise<MyLegalStatus[]> => {
    const { data, error } = await context.supabase.rpc("get_my_legal_status");
    if (error) throw new Error("Could not load your agreements.");
    return (data ?? []) as unknown as MyLegalStatus[];
  });

export const acceptLegalDocument = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: { slug: string; method?: string }) =>
    z.object({ slug: Slug, method: z.enum(CONSENT_METHODS).default("button") }).parse(input))
  .handler(async ({ data, context }): Promise<{ version: number }> => {
    const { data: version, error } = await context.supabase.rpc("accept_legal_document", { _slug: data.slug, _method: data.method });
    if (error) throw new Error(error.message);
    return { version: Number(version) };
  });

export type AdminLegalRow = LegalDocSummary & {
  latest_version: number | null; effective_date: string | null; has_review_notes: boolean; accepted_current: number; needs_reaccept: number;
};
export type AdminLegalVersion = PublicLegalVersion & { body: string; created_at: string };
export type AdminLegalDetail = {
  slug: string; title: string; category: LegalCategoryId; summary: string; external_path: string | null;
  requires_acceptance: boolean; published_version: number | null; review_notes: string;
  versions: AdminLegalVersion[];
  acceptances: { user_id: string; name: string; version: number; method: string; accepted_at: string; current: boolean }[];
};

export const adminListLegalDocuments = createServerFn({ method: "POST" })
  .middleware([requireAdmin])
  .handler(async ({ context }): Promise<AdminLegalRow[]> => {
    const { data, error } = await (context as any).supabase.rpc("admin_list_legal_documents");
    if (error) throw new Error(error.message);
    return (data ?? []) as AdminLegalRow[];
  });

export const adminGetLegalDocument = createServerFn({ method: "POST" })
  .middleware([requireAdmin])
  .inputValidator((input: { slug: string }) => ({ slug: Slug.parse(input.slug) }))
  .handler(async ({ data, context }): Promise<AdminLegalDetail | null> => {
    const { data: doc, error } = await (context as any).supabase.rpc("admin_get_legal_document", { _slug: data.slug });
    if (error) throw new Error(error.message);
    return (doc ?? null) as AdminLegalDetail | null;
  });

const DraftSchema = z.object({
  slug: Slug,
  title: z.string().trim().min(1).max(160),
  category: z.enum(LEGAL_CATEGORIES.map((c) => c.id) as [LegalCategoryId, ...LegalCategoryId[]]),
  summary: z.string().trim().max(300),
  body: z.string().max(100_000),
  effectiveDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).nullable(),
  changeNote: z.string().trim().max(300),
  requiresAcceptance: z.boolean(),
  reviewNotes: z.string().max(4000),
});

export const adminSaveLegalDraft = createServerFn({ method: "POST" })
  .middleware([requireAdmin])
  .inputValidator((input: z.input<typeof DraftSchema>) => DraftSchema.parse(input))
  .handler(async ({ data, context }): Promise<{ version: number }> => {
    const { data: version, error } = await (context as any).supabase.rpc("admin_save_legal_draft", {
      _slug: data.slug, _title: data.title, _category: data.category, _summary: data.summary, _body: data.body,
      _effective_date: data.effectiveDate, _change_note: data.changeNote,
      _requires_acceptance: data.requiresAcceptance, _review_notes: data.reviewNotes,
    });
    if (error) throw new Error(error.message);
    return { version: Number(version) };
  });

export const adminSetLegalPublished = createServerFn({ method: "POST" })
  .middleware([requireAdmin])
  .inputValidator((input: { slug: string; published: boolean }) => z.object({ slug: Slug, published: z.boolean() }).parse(input))
  .handler(async ({ data, context }): Promise<{ ok: true }> => {
    const { error } = await (context as any).supabase.rpc(
      data.published ? "admin_publish_legal_document" : "admin_unpublish_legal_document", { _slug: data.slug });
    if (error) throw new Error(error.message);
    return { ok: true };
  });
