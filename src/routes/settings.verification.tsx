import { createFileRoute, Link } from "@tanstack/react-router";
import { useCallback, useEffect, useState } from "react";
import { FileText, Loader2, ShieldCheck, Upload } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/lib/auth-context";
import { SettingsShell, Card } from "@/components/settings/SettingsShell";
import { Button } from "@/components/ui/button";
import {
  ACCOUNT_TYPE_LABEL, REVIEWED_ACCOUNT_TYPES, VERIFICATION_BUCKET, applicationFields, missingLabel, needsAdminApproval,
  statusCopy, stepProblem, verificationDocumentPath, verificationFileProblem, type AccountType, type ReviewedAccountType,
} from "@/lib/account-verification";

export const Route = createFileRoute("/settings/verification")({
  head: () => ({ meta: [
    { title: "Account Verification | Tunevio" },
    { name: "description", content: "Check your Tunevio host, DJ or record label verification status and send requested information." },
    { property: "og:title", content: "Account Verification | Tunevio" },
    { property: "og:description", content: "Check your Tunevio host, DJ or record label verification status and send requested information." },
    { property: "og:type", content: "website" },
    { name: "twitter:card", content: "summary" },
    { name: "robots", content: "noindex" },
  ] }),
  component: VerificationPage,
});

type Verification = {
  id: string; account_type: AccountType; status: string; display_status: string; message: string | null; missing: string[];
  legal_first_name: string | null; legal_last_name: string | null; date_of_birth: string | null; country: string | null;
  state_province: string | null; details: Record<string, string>; submitted_at: string; updated_at: string;
};

const INPUT = "w-full rounded-md border border-border bg-background px-3 py-2 text-base text-foreground sm:text-sm";

function VerificationPage() {
  const { user } = useAuth();
  const [rows, setRows] = useState<Verification[] | null>(null);
  const [applying, setApplying] = useState<ReviewedAccountType | null>(null);

  const load = useCallback(async () => {
    const { data, error } = await supabase.rpc("get_my_account_verification");
    if (error) { toast.error("Could not load your verification status"); setRows([]); return; }
    setRows((data ?? []) as unknown as Verification[]);
  }, []);
  useEffect(() => { if (user) void load(); }, [user, load]);

  if (!user) return <SettingsShell title="Verification" blurb="Sign in to see your verification status."><Link to="/login" className="text-sm text-primary underline">Sign in</Link></SettingsShell>;

  const have = new Set((rows ?? []).map((r) => r.account_type));
  const available = REVIEWED_ACCOUNT_TYPES.filter((t) => !have.has(t));

  return (
    <SettingsShell title="Verification" blurb="Hosts, DJs and record labels are reviewed by the Tunevio team before their tools unlock.">
      {rows === null && <p className="text-sm text-muted-foreground" role="status">Loading…</p>}
      {rows?.length === 0 && !applying && <p className="text-sm text-muted-foreground">You have no applications. Listener and artist accounts do not need approval.</p>}
      {rows?.map((row) => <ApplicationCard key={row.id} row={row} userId={user.id} onSaved={load} />)}
      {applying && <Card title={`Apply as ${ACCOUNT_TYPE_LABEL[applying]}`}>
        <ApplicationForm type={applying} initial={{}} userId={user.id} onSaved={async () => { setApplying(null); await load(); }} />
        <Button variant="ghost" size="sm" className="mt-2" onClick={() => setApplying(null)}>Cancel</Button>
      </Card>}
      {rows && !applying && available.length > 0 && <Card title="Apply for another account type">
        <div className="flex flex-wrap gap-2">
          {available.map((t) => <Button key={t} variant="outline" size="sm" onClick={() => setApplying(t)}>{ACCOUNT_TYPE_LABEL[t]}</Button>)}
        </div>
      </Card>}
    </SettingsShell>
  );
}

function ApplicationCard({ row, userId, onSaved }: { row: Verification; userId: string; onSaved: () => Promise<void> }) {
  const copy = statusCopy(row.display_status);
  const editable = needsAdminApproval(row.account_type) && !["approved", "suspended"].includes(row.status);
  const [open, setOpen] = useState(row.display_status === "incomplete_registration");
  const initial: Record<string, string> = {
    ...row.details, legal_first_name: row.legal_first_name ?? "", legal_last_name: row.legal_last_name ?? "",
    date_of_birth: row.date_of_birth ?? "", country: row.country ?? "", state_province: row.state_province ?? "",
  };
  return (
    <Card title={ACCOUNT_TYPE_LABEL[row.account_type] ?? row.account_type} icon={<ShieldCheck className="h-4 w-4 text-primary" />}>
      <p className="text-base font-semibold" data-testid="verification-status">{copy.label}</p>
      <p className="mt-1 text-sm text-muted-foreground">{copy.explanation}</p>
      {row.message && <p className="mt-3 rounded-md border border-border bg-muted p-3 text-sm"><span className="font-medium">Message from Tunevio: </span>{row.message}</p>}
      {row.missing.length > 0 && !["approved", "suspended"].includes(row.status) && (
        <div className="mt-3 text-sm">
          <p className="font-medium">Still needed:</p>
          <ul className="mt-1 list-disc pl-5 text-muted-foreground">{row.missing.map((m) => <li key={m}>{missingLabel(m)}</li>)}</ul>
          {row.missing.includes("profile_photo") && <Link to="/settings/profile" className="mt-1 inline-block text-primary underline">Add a profile photo</Link>}
        </div>
      )}
      <p className="mt-3 text-xs text-muted-foreground">Submitted {new Date(row.submitted_at).toLocaleDateString()} · Updated {new Date(row.updated_at).toLocaleDateString()}</p>
      {needsAdminApproval(row.account_type) && <Documents userId={userId} type={row.account_type} canUpload={editable} />}
      {editable && <div className="mt-4">
        <Button variant="outline" size="sm" onClick={() => setOpen((v) => !v)}>{open ? "Hide details" : "Update my details"}</Button>
        {open && needsAdminApproval(row.account_type) && <div className="mt-4"><ApplicationForm type={row.account_type} initial={initial} userId={userId} onSaved={onSaved} /></div>}
      </div>}
    </Card>
  );
}

function ApplicationForm({ type, initial, onSaved }: { type: ReviewedAccountType; initial: Record<string, string>; userId: string; onSaved: () => Promise<void> }) {
  const fields = applicationFields(type);
  const [values, setValues] = useState<Record<string, string>>(initial);
  const [busy, setBusy] = useState(false);
  const set = (key: string, value: string) => setValues((v) => ({ ...v, [key]: value }));

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    const problem = stepProblem(fields, values);
    if (problem) return toast.error(problem);
    setBusy(true);
    const { error } = await supabase.rpc("submit_account_application", { _type: type, _data: values });
    setBusy(false);
    if (error) return toast.error(error.message);
    toast.success("Application sent for review");
    await onSaved();
  }

  return (
    <form onSubmit={submit} className="grid max-w-xl gap-3">
      {fields.map((field) => {
        const value = values[field.key] ?? "";
        if (field.kind === "check") return (
          <label key={field.key} className="flex items-start gap-2 text-sm">
            <input type="checkbox" checked={value === "yes"} onChange={(e) => set(field.key, e.target.checked ? "yes" : "")} className="mt-1" />{field.label}
          </label>
        );
        return (
          <label key={field.key} className="grid gap-1 text-xs text-muted-foreground">{field.label}
            {field.kind === "textarea"
              ? <textarea value={value} onChange={(e) => set(field.key, e.target.value)} rows={4} maxLength={1000} className={INPUT} />
              : <input type={field.kind === "date" ? "date" : field.kind === "tel" ? "tel" : "text"} value={value} onChange={(e) => set(field.key, e.target.value)} maxLength={300} className={INPUT} />}
          </label>
        );
      })}
      <Button type="submit" disabled={busy} className="w-fit">{busy && <Loader2 className="h-4 w-4 animate-spin" />}Send for review</Button>
    </form>
  );
}

function Documents({ userId, type, canUpload }: { userId: string; type: string; canUpload: boolean }) {
  const [files, setFiles] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);
  const folder = `${userId}/${type}`;
  const load = useCallback(async () => {
    const { data } = await supabase.storage.from(VERIFICATION_BUCKET).list(folder, { limit: 50 });
    setFiles((data ?? []).map((f) => f.name));
  }, [folder]);
  useEffect(() => { void load(); }, [load]);

  async function upload(file: File | undefined) {
    if (!file) return;
    const problem = verificationFileProblem(file);
    if (problem) return toast.error(problem);
    setBusy(true);
    const { error } = await supabase.storage.from(VERIFICATION_BUCKET).upload(verificationDocumentPath(userId, type, file.name), file, { contentType: file.type });
    setBusy(false);
    if (error) return toast.error("Upload failed. Please try again.");
    toast.success("Document uploaded");
    await load();
  }

  return (
    <div className="mt-4 border-t border-border pt-4">
      <p className="text-sm font-medium">Verification documents</p>
      <p className="mt-1 text-xs text-muted-foreground">Private. Only you and Tunevio administrators can see these. PDF, JPG, PNG or WebP, up to 10 MB.</p>
      <ul className="mt-2 space-y-1 text-sm">
        {files.length === 0 && <li className="text-muted-foreground">No documents uploaded.</li>}
        {files.map((name) => <li key={name} className="flex items-center gap-2 break-all"><FileText className="h-4 w-4 shrink-0 text-muted-foreground" />{name.replace(/^\d+-/, "")}</li>)}
      </ul>
      {canUpload && <label className="mt-3 inline-flex cursor-pointer items-center gap-2 rounded-md border border-border px-3 py-2 text-sm font-medium hover:bg-muted">
        {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Upload className="h-4 w-4" />} Upload a document
        <input type="file" accept="application/pdf,image/jpeg,image/png,image/webp" className="sr-only" disabled={busy} onChange={(e) => { void upload(e.target.files?.[0]); e.target.value = ""; }} />
      </label>}
    </div>
  );
}
