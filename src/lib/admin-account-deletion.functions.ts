// @auth-exempt: requireAdmin verifies the caller before the privileged deletion handler.
import { createServerFn } from "@tanstack/react-start";
import { requireAdmin } from "./admin-guard";
import { adminDeleteAccountInput } from "./account-deletion";

export const deleteUserAccount = createServerFn({ method: "POST" })
  .middleware([requireAdmin])
  .inputValidator((input: unknown) => adminDeleteAccountInput.parse(input))
  .handler(async ({ data, context }) => {
    const { deleteManagedAccount } = await import("./admin-account-deletion.server");
    return deleteManagedAccount(context.userId, data.userId);
  });