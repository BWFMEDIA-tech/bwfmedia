import { supabaseAdmin } from "@/integrations/supabase/client.server";
import { deleteAccountById } from "./account-deletion.server";

export async function deleteManagedAccount(actorId: string, userId: string) {
  if (actorId === userId) throw new Error("Use Account Settings to delete your own account.");
  const { data: isAdmin, error: roleError } = await supabaseAdmin.rpc("has_role", { _user_id: actorId, _role: "admin" });
  if (roleError || isAdmin !== true) throw new Error("Admin access required.");
  const target = await supabaseAdmin.auth.admin.getUserById(userId);
  if (target.error || !target.data.user) throw new Error("Account not found.");
  // Fail closed if the destructive action cannot be recorded. Store no personal details.
  const audit = await supabaseAdmin.from("admin_audit_log").insert({
    actor_id: actorId, action: "account.delete.requested", category: "admin",
    target_type: "user", target_id: userId, summary: "Confirmed account deletion requested",
    metadata: { financial_retention_years: 7 },
  });
  if (audit.error) throw new Error("Could not record deletion. The account has not been deleted.");
  const result = await deleteAccountById(userId);
  await supabaseAdmin.from("admin_audit_log").insert({
    actor_id: actorId, action: "deleted" in result ? "account.delete.completed" : "account.delete.failed",
    category: "admin", target_type: "user", target_id: userId,
    summary: "deleted" in result ? "Account deleted; financial records retained" : "Account cleanup requires retry",
  });
  return result;
}