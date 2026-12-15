import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useCallback, useEffect, useState } from "react";
import { LoaderCircle } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { lovable } from "@/integrations/lovable/index";
import { Button } from "@/components/ui/button";

export const Route = createFileRoute("/admin/login")({
  ssr: false,
  head: () => ({
    meta: [
      { title: "Admin Login - Tunevio" },
      { name: "robots", content: "noindex, nofollow" },

{ name: "description", content: "Tunevio admin login. Authorized administration and account management." },
{ property: "og:title", content: "Admin Login - Tunevio" },
{ property: "og:description", content: "Tunevio admin login. Authorized administration and account management." },
{ property: "og:type", content: "website" },
{ name: "twitter:card", content: "summary_large_image" }],
  }),
  component: AdminLoginPage,
});

function AdminLoginPage() {
  const navigate = useNavigate();
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [checking, setChecking] = useState(true);

  const verifyAdmin = useCallback(async (isActive: () => boolean) => {
    const { data, error: userError } = await supabase.auth.getUser();
    if (!isActive()) return;
    if (userError || !data.user) return;
    const { data: roleRow, error: roleError } = await supabase
      .from("user_roles").select("role")
      .eq("user_id", data.user.id).eq("role", "admin").maybeSingle();
    if (!isActive()) return;
    if (roleError) throw new Error("Unable to check admin access. Please try again.");
    if (!roleRow) throw new Error("This account does not have admin access. Sign in with an authorized admin account.");
    await navigate({ to: "/admin/bookings", replace: true });
  }, [navigate]);

  useEffect(() => {
    let active = true;
    void verifyAdmin(() => active).catch(err => {
      if (active) setError(err instanceof Error ? err.message : "Unable to check admin access. Please try again.");
    }).finally(() => { if (active) setChecking(false); });
    return () => { active = false; };
  }, [verifyAdmin]);

  async function onGoogle() {
    if (loading || checking) return;
    setError(null);
    setLoading(true);
    try {
      const result = await lovable.auth.signInWithOAuth("google", {
        redirect_uri: window.location.origin + "/admin/login",
      });
      if (result.error) throw new Error(result.error.message ?? "Google sign-in failed");
      if (result.redirected) return;
      setChecking(true);
      await verifyAdmin(() => true);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Google sign-in failed. Please try again.");
    } finally {
      setChecking(false);
      setLoading(false);
    }
  }

  if (checking) return (
    <div className="min-h-screen flex flex-col items-center justify-center gap-3 bg-background text-foreground" role="status">
      <LoaderCircle className="h-6 w-6 animate-spin motion-reduce:animate-none text-primary" aria-hidden="true" />
      <p>Checking admin access…</p>
    </div>
  );

  return (
    <div className="min-h-screen flex items-center justify-center bg-background px-4">
      <div className="w-full max-w-sm border border-border rounded-lg p-8 bg-card space-y-5">
        <div>
          <h1 className="text-2xl font-semibold text-foreground">Admin Console</h1>
          <p className="text-sm text-muted-foreground mt-1">
            Sign in with Google to manage bookings
          </p>
        </div>

        <Button type="button" variant="outline" className="w-full" onClick={onGoogle} disabled={loading}>
          <svg className="mr-2 h-4 w-4" viewBox="0 0 24 24" aria-hidden="true">
            <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"/>
            <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.99.66-2.25 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"/>
            <path fill="#FBBC05" d="M5.84 14.1c-.22-.66-.35-1.36-.35-2.1s.13-1.44.35-2.1V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l3.66-2.83z"/>
            <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.83C6.71 7.31 9.14 5.38 12 5.38z"/>
          </svg>
          {loading ? "Redirecting…" : "Continue with Google"}
        </Button>

        {error && <p className="text-sm text-destructive">{error}</p>}

        <p className="text-xs text-muted-foreground text-center pt-2 border-t border-border">
          Only Google sign-in is allowed. Your account must be granted the admin role to access bookings.
        </p>
      </div>
    </div>
  );
}
