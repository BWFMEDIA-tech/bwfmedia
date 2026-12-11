import { createFileRoute, useNavigate, Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { useAuth } from "@/lib/auth-context";
import { listUsers, assignRole, removeRole, USER_TYPES, type UserType } from "@/lib/admin-users.functions";
import { toast } from "sonner";
import { Users, ArrowLeft, Plus, X, Search } from "lucide-react";
import { SignedImg } from "@/components/ui/signed-img";
import { deleteUserAccount } from "@/lib/admin-account-deletion.functions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Trash2, Loader2 } from "lucide-react";
import { AlertDialog, AlertDialogContent, AlertDialogHeader, AlertDialogTitle, AlertDialogDescription, AlertDialogFooter, AlertDialogCancel } from "@/components/ui/alert-dialog";

export const Route = createFileRoute("/admin/users")({
  head: () => ({
    meta: [
      { title: "User Management — Tunevio Control Center" },
      { name: "description", content: "Manage Tunevio accounts, roles and protected account deletion." },
      { property: "og:title", content: "User Management — Tunevio Control Center" },
      { property: "og:description", content: "Private Tunevio account administration." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: AdminUsersPage,
});

const ROLES = ["admin", "host", "artist", "moderator", "member"] as const;

type UserRow = {
  id: string;
  email: string | null;
  display_name: string | null;
  avatar_url: string | null;
  created_at: string;
  last_sign_in_at: string | null;
  roles: string[];
  types: UserType[];
  labels: string[];
};

const TYPE_LABEL: Record<UserType, string> = { host: "Hosts", listener: "Listeners", label: "Record Labels", artist: "Artists", admin: "Admins" };
const TYPE_BADGE: Record<UserType, string> = {
  host: "bg-cyan-500/15 text-cyan-200", listener: "bg-sky-500/15 text-sky-200", label: "bg-blue-500/20 text-blue-200",
  artist: "bg-indigo-500/20 text-indigo-200", admin: "bg-white/15 text-white",
};

function AdminUsersPage() {
  const auth = useAuth();
  const navigate = useNavigate();
  const list = useServerFn(listUsers);
  const assign = useServerFn(assignRole);
  const remove = useServerFn(removeRole);
  const deleteAccount = useServerFn(deleteUserAccount);
  const isAdmin = auth.roles.includes("admin");

  const [rows, setRows] = useState<UserRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [types, setTypes] = useState<UserType[]>([]);
  const [sort, setSort] = useState<"newest" | "oldest" | "last_sign_in" | "name">("newest");
  const [page, setPage] = useState(1);
  const [perPage, setPerPage] = useState(25);
  const [total, setTotal] = useState(0);
  const [counts, setCounts] = useState<Partial<Record<UserType, number>>>({});
  const [deleteTarget, setDeleteTarget] = useState<UserRow | null>(null);
  const [confirmation, setConfirmation] = useState("");
  const [deleting, setDeleting] = useState(false);

  const onDelete = async () => {
    if (!deleteTarget || confirmation !== "DELETE" || deleting) return;
    setDeleting(true);
    try {
      const result = await deleteAccount({ data: { userId: deleteTarget.id, confirmation: "DELETE" } });
      if ("error" in result) { toast.error(result.error); return; }
      setRows((current) => current.filter((row) => row.id !== deleteTarget.id));
      setDeleteTarget(null);
      setConfirmation("");
      toast.success("Account deleted. Required financial records are retained.");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Account deletion could not finish safely.");
    } finally { setDeleting(false); }
  };

  useEffect(() => {
    if (!auth.loading && !auth.rolesLoading && !isAdmin) navigate({ to: "/access-denied" });
  }, [auth.loading, isAdmin, navigate]);

  const load = async () => {
    setLoading(true);
    try {
      const r = await list({ data: { search, types, sort, page, perPage } });
      setRows(r.users as UserRow[]);
      setTotal(r.total);
      setCounts(r.counts);
    } catch (e: any) {
      toast.error(e?.message ?? "Failed to load users");
    } finally {
      setLoading(false);
    }
  };

  // Real-time results: refresh shortly after typing or any filter change.
  useEffect(() => {
    if (!isAdmin) return;
    const t = setTimeout(() => { void load(); }, 250);
    return () => clearTimeout(t);
  }, [isAdmin, search, types, sort, page, perPage]);
  useEffect(() => { setPage(1); }, [search, types, sort, perPage]);
  const toggleType = (t: UserType) => setTypes((cur) => (cur.includes(t) ? cur.filter((x) => x !== t) : [...cur, t]));
  const pages = Math.max(1, Math.ceil(total / perPage));

  const onAssign = async (userId: string, role: typeof ROLES[number]) => {
    const target = rows.find((r) => r.id === userId);
    const label = target?.display_name || target?.email || userId.slice(0, 8);
    const confirmText =
      role === "admin"
        ? `Grant FULL ADMIN to ${label}? They will gain unrestricted Control Center access. Type "GRANT ADMIN" to confirm.`
        : `Grant role "${role}" to ${label}?`;
    if (role === "admin") {
      const answer = prompt(confirmText, "");
      if (answer !== "GRANT ADMIN") {
        toast.message("Cancelled — confirmation phrase didn't match.");
        return;
      }
    } else if (!confirm(confirmText)) {
      return;
    }
    try {
      await assign({ data: { userId, role } });
      toast.success(`Granted ${role} (audit logged)`);
      load();
    } catch (e: any) {
      toast.error(e?.message ?? "Failed");
    }
  };

  const onRemove = async (userId: string, role: string) => {
    const target = rows.find((r) => r.id === userId);
    const label = target?.display_name || target?.email || userId.slice(0, 8);
    if (role === "admin") {
      const answer = prompt(
        `Revoke ADMIN from ${label}? This removes Control Center access. Type "REVOKE ADMIN" to confirm.`,
        "",
      );
      if (answer !== "REVOKE ADMIN") {
        toast.message("Cancelled — confirmation phrase didn't match.");
        return;
      }
    } else if (!confirm(`Remove role "${role}" from ${label}?`)) {
      return;
    }
    try {
      await remove({ data: { userId, role: role as typeof ROLES[number] } });
      toast.success(`Removed ${role} (audit logged)`);
      load();
    } catch (e: any) {
      toast.error(e?.message ?? "Failed");
    }
  };

  if (auth.loading || !isAdmin) return null;

  return (
    <main className="min-h-screen bg-[#07070d] text-white">
      <div className="mx-auto max-w-6xl px-6 py-10">
        <Link to="/admin" className="inline-flex items-center gap-2 text-sm text-white/60 hover:text-white">
          <ArrowLeft className="h-4 w-4" /> Control Center
        </Link>
        <h1 className="mt-4 text-3xl font-bold flex items-center gap-3">
          <Users className="h-7 w-7 text-violet-400" /> User Management
        </h1>
        <p className="mt-1 text-white/55">Assign roles across the network. Removing your own admin role is blocked.</p>

        <div className="mt-6 space-y-3">
          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-white/40" />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              aria-label="Search users"
              placeholder="Search by name, email, label or user ID…"
              className="w-full rounded-lg border border-white/10 bg-white/5 pl-9 pr-9 py-2 text-base placeholder:text-white/30 focus:border-cyan-400 outline-none sm:text-sm"
            />
            {search && <button type="button" aria-label="Clear search" onClick={() => setSearch("")} className="absolute right-2 top-1/2 -translate-y-1/2 p-1 text-white/50 hover:text-white"><X className="h-4 w-4" /></button>}
          </div>
          <div className="flex flex-wrap items-center gap-2" role="group" aria-label="Filter by account type">
            <button type="button" aria-pressed={types.length === 0} onClick={() => setTypes([])} className={`rounded-full border px-3 py-1.5 text-xs ${types.length === 0 ? "border-cyan-400 bg-cyan-400/15 text-cyan-100" : "border-white/10 text-white/60"}`}>All users</button>
            {USER_TYPES.map((t) => (
              <button key={t} type="button" aria-pressed={types.includes(t)} onClick={() => toggleType(t)} className={`rounded-full border px-3 py-1.5 text-xs ${types.includes(t) ? "border-cyan-400 bg-cyan-400/15 text-cyan-100" : "border-white/10 text-white/60"}`}>
                {TYPE_LABEL[t]}{counts[t] !== undefined ? ` · ${counts[t]}` : ""}
              </button>
            ))}
            <div className="ml-auto flex gap-2">
              <select aria-label="Sort users" value={sort} onChange={(e) => setSort(e.target.value as typeof sort)} className="rounded-md border border-white/10 bg-[#0d0d18] px-2 py-1.5 text-xs">
                <option value="newest">Newest joined</option><option value="oldest">Oldest joined</option><option value="last_sign_in">Last sign-in</option><option value="name">Name A–Z</option>
              </select>
              <select aria-label="Users per page" value={perPage} onChange={(e) => setPerPage(Number(e.target.value))} className="rounded-md border border-white/10 bg-[#0d0d18] px-2 py-1.5 text-xs">
                {[10, 25, 50, 100].map((n) => <option key={n} value={n}>{n} / page</option>)}
              </select>
            </div>
          </div>
        </div>

        <div className="mt-6 overflow-x-auto overscroll-x-contain [-webkit-overflow-scrolling:touch] rounded-xl border border-white/10">
          <table className="w-full min-w-[720px] text-sm">
            <thead className="bg-white/5 text-left text-xs uppercase tracking-wider text-white/50">
              <tr>
                <th className="px-4 py-3">User</th>
                <th className="px-4 py-3">Account type</th>
                <th className="px-4 py-3">Roles</th>
                <th className="px-4 py-3">Last sign-in</th>
                <th className="px-4 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr><td colSpan={5} className="px-4 py-8 text-center text-white/50">Loading…</td></tr>
              ) : rows.length === 0 ? (
                <tr><td colSpan={5} className="px-4 py-8 text-center text-white/50">No users.</td></tr>
              ) : rows.map((u) => (
                <tr key={u.id} className="border-t border-white/5 align-top">
                  <td className="px-4 py-3">
                    <div className="flex items-center gap-3">
                      <Link
                        to="/artist/$id"
                        params={{ id: u.id }}
                        className="flex min-w-0 items-center gap-3 group"
                      >
                        {u.avatar_url ? (
                          <SignedImg src={u.avatar_url} alt="" className="h-8 w-8 rounded-full object-cover transition group-hover:ring-2 group-hover:ring-white/30" />
                        ) : (
                          <div className="h-8 w-8 rounded-full bg-white/10 transition group-hover:ring-2 group-hover:ring-white/30" />
                        )}
                        <div className="min-w-0">
                          <div className="font-medium group-hover:underline group-hover:text-white">{u.display_name || u.email || u.id.slice(0, 8)}</div>
                          <div className="text-xs text-white/40">{u.email}</div>
                        </div>
                      </Link>
                    </div>
                  </td>
                  <td className="px-4 py-3">
                    <div className="flex flex-wrap gap-1">
                      {u.types.map((t) => <span key={t} className={`rounded-full px-2 py-0.5 text-xs ${TYPE_BADGE[t]}`}>{TYPE_LABEL[t].replace(/s$/, "")}</span>)}
                    </div>
                    {u.labels.length > 0 && <div className="mt-1 text-xs text-white/50">{u.labels.join(", ")}</div>}
                    <div className="mt-1 text-[11px] text-white/35">Joined {new Date(u.created_at).toLocaleDateString()}</div>
                  </td>
                  <td className="px-4 py-3">
                    <div className="flex flex-wrap gap-1">
                      {u.roles.length === 0 && <span className="text-xs text-white/40">none</span>}
                      {u.roles.map((r) => (
                        <span
                          key={r}
                          className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs ${
                            r === "admin" ? "bg-violet-500/20 text-violet-200"
                            : r === "moderator" ? "bg-amber-500/20 text-amber-200"
                            : r === "artist" ? "bg-emerald-500/20 text-emerald-200"
                            : "bg-white/10 text-white/60"
                          }`}
                        >
                          {r}
                          <button
                            onClick={() => onRemove(u.id, r)}
                            className="opacity-60 hover:opacity-100"
                            aria-label={`Remove ${r}`}
                          >
                            <X className="h-3 w-3" />
                          </button>
                        </span>
                      ))}
                    </div>
                  </td>
                  <td className="px-4 py-3 text-white/60">
                    {u.last_sign_in_at ? new Date(u.last_sign_in_at).toLocaleDateString() : "—"}
                  </td>
                  <td className="px-4 py-3 text-right">
                    <select
                      defaultValue=""
                      onChange={(e) => {
                        const v = e.target.value as typeof ROLES[number] | "";
                        if (v) onAssign(u.id, v);
                        e.target.value = "";
                      }}
                      className="rounded-md border border-white/10 bg-[#0d0d18] px-2 py-1 text-xs text-white"
                    >
                      <option value="">+ Add role…</option>
                      {ROLES.filter((r) => !u.roles.includes(r)).map((r) => (
                        <option key={r} value={r}>{r}</option>
                      ))}
                    </select>
                    <Button
                      variant="ghost" size="icon" className="ml-2 text-muted-foreground hover:text-destructive"
                      aria-label={`Delete account: ${u.email || u.display_name || u.id}`}
                      title={u.id === auth.user?.id ? "Delete your own account in Account Settings" : "Delete account"}
                      disabled={u.id === auth.user?.id || deleting}
                      onClick={() => { setDeleteTarget(u); setConfirmation(""); }}
                    ><Trash2 /></Button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <nav aria-label="User pages" className="mt-4 flex flex-wrap items-center justify-between gap-3 text-sm text-white/60">
          <span>{total === 0 ? "No matching users" : `Showing ${(page - 1) * perPage + 1}–${Math.min(page * perPage, total)} of ${total} users`}</span>
          <div className="flex items-center gap-2">
            <Button size="sm" variant="outline" disabled={page <= 1 || loading} onClick={() => setPage((p) => p - 1)}>Previous</Button>
            <span>Page {page} of {pages}</span>
            <Button size="sm" variant="outline" disabled={page >= pages || loading} onClick={() => setPage((p) => p + 1)}>Next</Button>
          </div>
        </nav>
        <AlertDialog open={deleteTarget !== null} onOpenChange={(open) => { if (!open && !deleting) setDeleteTarget(null); }}>
          <AlertDialogContent className="max-w-[calc(100%-2rem)] sm:max-w-lg">
            <AlertDialogHeader>
              <AlertDialogTitle>Delete this account permanently?</AlertDialogTitle>
              <AlertDialogDescription>
                {deleteTarget?.display_name || "Account"} ({deleteTarget?.email || deleteTarget?.id}). This removes sign-in access and personal content and cancels active subscriptions. Payment and earnings records are retained for seven years. This cannot be undone.
              </AlertDialogDescription>
            </AlertDialogHeader>
            <label htmlFor="delete-account-confirmation" className="text-sm">Type DELETE to confirm</label>
            <Input id="delete-account-confirmation" value={confirmation} onChange={(event) => setConfirmation(event.target.value)} disabled={deleting} autoComplete="off" />
            <AlertDialogFooter>
              <AlertDialogCancel disabled={deleting}>Cancel</AlertDialogCancel>
              <Button variant="destructive" disabled={confirmation !== "DELETE" || deleting} onClick={onDelete}>
                {deleting ? <Loader2 className="animate-spin" /> : <Trash2 />}{deleting ? "Deleting…" : "Delete account"}
              </Button>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>
      </div>
    </main>
  );
}
