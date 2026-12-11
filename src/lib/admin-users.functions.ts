// @auth-exempt: admin-only fn; verifies has_role("admin") inside handler before any privileged work.
import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireAdmin } from "@/lib/admin-guard";
import { logAudit } from "@/lib/audit.server";

const APP_ROLES = ["admin", "host", "artist", "moderator", "member"] as const;

export const USER_TYPES = ["host", "listener", "label", "artist", "admin"] as const;
export type UserType = (typeof USER_TYPES)[number];

export const listUsers = createServerFn({ method: "POST" })
  .middleware([requireAdmin])
  .inputValidator((input) =>
    z
      .object({
        search: z.string().max(200).optional(),
        types: z.array(z.enum(USER_TYPES)).max(5).optional(),
        sort: z.enum(["newest", "oldest", "last_sign_in", "name"]).default("newest"),
        page: z.number().int().min(1).max(1000).default(1),
        perPage: z.number().int().min(1).max(200).default(25),
      })
      .parse(input ?? {}),
  )
  .handler(async ({ data }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const admin = supabaseAdmin as any;
    // Read every account (bounded) so search and type filters cover all users, not one page.
    const users: any[] = [];
    for (let page = 1; page <= 50; page++) {
      const { data: list, error } = await admin.auth.admin.listUsers({ page, perPage: 1000 });
      if (error) throw new Error(error.message);
      const batch = list?.users ?? [];
      users.push(...batch);
      if (batch.length < 1000) break;
    }
    const [roles, profiles, hosts, labels, members] = await Promise.all([
      admin.from("user_roles").select("user_id, role"),
      admin.from("profiles").select("id, display_name, avatar_url"),
      admin.from("host_profiles").select("user_id, status, verified"),
      admin.from("labels").select("id, name, owner_id"),
      admin.from("label_members").select("user_id, label_id"),
    ]);
    const roleMap = new Map<string, string[]>();
    for (const r of roles.data ?? []) roleMap.set(r.user_id, [...(roleMap.get(r.user_id) ?? []), r.role]);
    const profileMap = new Map<string, any>((profiles.data ?? []).map((p: any) => [p.id, p]));
    const hostSet = new Set<string>((hosts.data ?? []).map((h: any) => h.user_id));
    const labelName = new Map<string, string>((labels.data ?? []).map((l: any) => [l.id, l.name]));
    const userLabels = new Map<string, Set<string>>();
    const addLabel = (uid: string, name?: string) => { if (!name) return; const set = userLabels.get(uid) ?? new Set(); set.add(name); userLabels.set(uid, set); };
    for (const l of labels.data ?? []) addLabel(l.owner_id, l.name);
    for (const m of members.data ?? []) addLabel(m.user_id, labelName.get(m.label_id));

    const q = (data.search ?? "").trim().toLowerCase();
    const wanted = new Set(data.types ?? []);
    const all = users.map((u) => {
      const r = roleMap.get(u.id) ?? [];
      const labelsFor = [...(userLabels.get(u.id) ?? [])];
      const types: UserType[] = [];
      if (r.includes("host") || hostSet.has(u.id)) types.push("host");
      if (labelsFor.length) types.push("label");
      if (r.includes("artist")) types.push("artist");
      if (r.includes("admin")) types.push("admin");
      if (r.includes("member") || r.includes("listener") || !r.some((x) => ["artist", "host", "admin", "moderator"].includes(x)) && !labelsFor.length) types.push("listener");
      return {
        id: u.id,
        email: u.email ?? null,
        created_at: u.created_at,
        last_sign_in_at: u.last_sign_in_at ?? null,
        roles: r,
        types,
        labels: labelsFor,
        display_name: profileMap.get(u.id)?.display_name ?? null,
        avatar_url: profileMap.get(u.id)?.avatar_url ?? null,
      };
    });
    const filtered = all.filter((r) =>
      (!wanted.size || r.types.some((t) => wanted.has(t))) &&
      (!q || (r.email ?? "").toLowerCase().includes(q) || (r.display_name ?? "").toLowerCase().includes(q) ||
        r.id.toLowerCase().includes(q) || r.labels.some((l) => l.toLowerCase().includes(q))),
    );
    const time = (v: string | null) => (v ? new Date(v).getTime() : 0);
    filtered.sort((a, b) =>
      data.sort === "oldest" ? time(a.created_at) - time(b.created_at)
      : data.sort === "last_sign_in" ? time(b.last_sign_in_at) - time(a.last_sign_in_at)
      : data.sort === "name" ? (a.display_name || a.email || "").localeCompare(b.display_name || b.email || "")
      : time(b.created_at) - time(a.created_at));
    const counts = Object.fromEntries(USER_TYPES.map((t) => [t, all.filter((r) => r.types.includes(t)).length])) as Record<UserType, number>;
    const from = (data.page - 1) * data.perPage;
    return { users: filtered.slice(from, from + data.perPage), total: filtered.length, allTotal: all.length, counts };
  });

export const assignRole = createServerFn({ method: "POST" })
  .middleware([requireAdmin])
  .inputValidator((input) =>
    z
      .object({
        userId: z.string().uuid(),
        role: z.enum(APP_ROLES),
      })
      .parse(input),
  )
  .handler(async ({ data, context }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { error } = await (supabaseAdmin as any)
      .from("user_roles")
      .upsert({ user_id: data.userId, role: data.role }, { onConflict: "user_id,role" });
    if (error) throw new Error(error.message);
    await logAudit({
      actorId: (context as any).userId,
      action: "role.assign",
      category: "role",
      targetType: "user",
      targetId: data.userId,
      summary: `Granted role "${data.role}"`,
      metadata: { role: data.role },
    });
    return { ok: true };
  });

export const removeRole = createServerFn({ method: "POST" })
  .middleware([requireAdmin])
  .inputValidator((input) =>
    z
      .object({
        userId: z.string().uuid(),
        role: z.enum(APP_ROLES),
      })
      .parse(input),
  )
  .handler(async ({ data, context }) => {
    if (data.role === "admin" && data.userId === (context as any).userId) {
      throw new Error("Cannot remove your own admin role");
    }
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { error } = await (supabaseAdmin as any)
      .from("user_roles")
      .delete()
      .eq("user_id", data.userId)
      .eq("role", data.role);
    if (error) throw new Error(error.message);
    await logAudit({
      actorId: (context as any).userId,
      action: "role.remove",
      category: "role",
      targetType: "user",
      targetId: data.userId,
      summary: `Removed role "${data.role}"`,
      metadata: { role: data.role },
    });
    return { ok: true };
  });