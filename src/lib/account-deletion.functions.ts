import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { deleteAccountInput } from "./account-deletion";

export const deleteMyAccount = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => deleteAccountInput.parse(input))
  .handler(async ({ context }) => {
    const { deleteAccountById } = await import("./account-deletion.server");
    return deleteAccountById(context.userId);
  });
