import { createFileRoute } from "@tanstack/react-router";
import { nativeAuthAssociation } from "@/lib/native-auth-policy";

/** Public Apple domain ownership metadata only; no account or credential data. */
export const Route = createFileRoute("/.well-known/apple-app-site-association")({
  server: { handlers: {
    GET: () => Response.json(nativeAuthAssociation, {
      headers: { "Cache-Control": "public, max-age=3600", "X-Content-Type-Options": "nosniff" },
    }),
  } },
});