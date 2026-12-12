import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

const report = z.object({
  reason: z.string().min(1).max(80),
  trackId: z.string().max(80),
  mediaType: z.enum(["audio", "video"]),
  state: z.string().max(200),
  inApp: z.boolean(),
  agent: z.string().max(200),
  path: z.string().max(120),
  steps: z.array(z.object({ ms: z.number().min(0).max(600_000), step: z.string().max(40), detail: z.string().max(160).optional() })).max(30),
});

/** Writes a signed-in listener's failed song start to the server log. Stores nothing. */
export const reportPlaybackIssue = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input) => report.parse(input))
  .handler(async ({ data, context }) => {
    console.warn("[playback-issue]", JSON.stringify({ user: context.userId, ...data }));
    return { ok: true };
  });
