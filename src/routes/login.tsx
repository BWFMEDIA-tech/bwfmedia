import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { ArrowRight } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { AccountScreen } from "@/components/auth/AccountScreen";
import { accountErrorMessage, accountLoginDestination, safeAccountDestination } from "@/lib/account-access";
import { AppleSignInButton } from "@/components/auth/AppleSignInButton";
import { Button } from "@/components/ui/button";
import { finishAccountOAuth } from "@/lib/account-social";
import { signInAccountSocial } from "@/lib/account-native-social";
import { onboardingDone, onboardingRoute, pendingOnboarding } from "@/lib/role-onboarding";

type SignedInUser = { id: string; created_at?: string | null; user_metadata?: Record<string, unknown> | null };

export const Route = createFileRoute("/login")({
  head: () => ({ meta: [
    { title: "Sign in — Tunevio" },
    { name: "description", content: "Sign in to your Tunevio account to discover music and connect with artists." },
    { property: "og:title", content: "Sign in — Tunevio" },
    { property: "og:description", content: "Sign in to your Tunevio account to discover music and connect with artists." },
    { property: "og:type", content: "website" },
    { name: "twitter:card", content: "summary" },
  ] }),
  validateSearch: (s: Record<string, unknown>): { next?: string } => {
    const raw =
      (typeof s.next === "string" && s.next) ||
      (typeof s.redirect === "string" && s.redirect) ||
      "";
    // Same-origin relative paths only — never an absolute/off-site URL.
    const next = safeAccountDestination(raw);
    return next ? { next } : {};
  },
  component: LoginPage,
});

function LoginPage() {
  const nav = useNavigate();
  const { next } = Route.useSearch();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [socialLoading, setSocialLoading] = useState<"apple" | null>(null);
  const [failed, setFailed] = useState<string | null>(null);

  // Navigation only. A newly registered member with no requested page continues
  // into their role's plans once; everyone else keeps the usual destination.
  const enter = (user: SignedInUser, roles: string[], destination?: string) => {
    const owed = destination || roles.includes("admin") ? null : pendingOnboarding(user, onboardingDone(user.id));
    return owed ? nav({ ...onboardingRoute(owed, roles), replace: true }) : nav({ to: accountLoginDestination(roles, destination), replace: true });
  };

  // If a session already exists (e.g. returning from Apple OAuth), move on.
  // Do not call another auth method from onAuthStateChange: doing so can block
  // the auth client's internal session lock and leave the form stuck loading.
  useEffect(() => {
    let cancelled = false;
    const go = async () => {
      try {
        const { data, error } = await supabase.auth.getUser();
        if (cancelled || error || !data.user) return;
        let saved: string | undefined;
        try {
          saved = safeAccountDestination(sessionStorage.getItem("bwf:post-login"));
          sessionStorage.removeItem("bwf:post-login");
        } catch { /* Browser storage must not block sign-in. */ }
        const { data: roles, error: roleError } = await supabase.from("user_roles").select("role").eq("user_id", data.user.id);
        if (cancelled || roleError) return;
        await enter(data.user, (roles ?? []).map(r => r.role), next ?? saved);
      } catch {
        // Keep the sign-in form available when a stale browser session cannot
        // be restored; submitting the form will establish a fresh session.
      }
    };
    void go();
    return () => {
      cancelled = true;
    };
  }, [next, nav]);

  const onSocial = async (provider: "apple") => {
    if (loading || socialLoading) return;
    setFailed(null);
    setSocialLoading(provider);
    try {
      try { if (next) sessionStorage.setItem("bwf:post-login", next); } catch { /* Optional storage. */ }
      const result = await signInAccountSocial(provider);
      const outcome = await finishAccountOAuth(result, async () => {
        const { data, error } = await supabase.auth.getUser();
        return { user: data.user, error };
      }, next);
      // They chose to sign in, so remember on this device that an account
      // exists and future visits to the public welcome page go to sign-in.
      try {
        window.localStorage.setItem("tunevio:has-account", "1");
      } catch {
        // Storage unavailable — skip the remember step.
      }
      if (outcome.redirected) return;
      const { data, error } = await supabase.auth.getUser();
      if (error || !data.user) throw new Error("Unable to confirm your sign-in. Please try again.");
      const { data: roles, error: roleError } = await supabase.from("user_roles").select("role").eq("user_id", data.user.id);
      if (roleError) throw new Error("Unable to load your account access. Please try again.");
      await enter(data.user, (roles ?? []).map(r => r.role), next);
    } catch (error) {
      setSocialLoading(null);
      toast.error(error instanceof Error ? error.message : "Unable to connect to Apple. Please try again.");
    } finally {
      setSocialLoading(null);
    }
  };

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (loading || socialLoading) return;
    setLoading(true);
    setFailed(null);
    try {
      const { data, error } = await supabase.auth.signInWithPassword({ email: email.trim(), password });
      if (error) {
        setLoading(false);
        const message = accountErrorMessage(error, "signin");
        setFailed(message);
        return toast.error(message);
      }
      // Remember on this device that an account exists, so future visits to
      // the public welcome page go straight to sign-in.
      try {
        window.localStorage.setItem("tunevio:has-account", "1");
      } catch {
        // Storage unavailable — skip the remember step.
      }
      toast.success("Signed in");
      const uid = data.user?.id;
      if (!uid) throw new Error("Missing signed-in account");
      const { data: roles, error: roleError } = await supabase.from("user_roles").select("role").eq("user_id", uid);
      if (roleError) throw roleError;
      await enter(data.user!, (roles ?? []).map(r => r.role), next);
    } catch {
      const message = accountErrorMessage({}, "signin");
      setFailed(message);
      toast.error(message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <AccountScreen>
        <h1 className="tunevio-account-heading text-center font-bold uppercase text-foreground">
          Welcome back.<br /><span className="text-primary">Your stage awaits.</span>
        </h1>
        <p className="tunevio-account-subtitle text-center text-muted-foreground">Sign in to your Tunevio account.</p>

        <form onSubmit={submit} className="flex flex-col gap-3">
          <input type="email" required placeholder="Email" value={email} onChange={(e) => setEmail(e.target.value)}
            className="rounded-md border border-input bg-background px-3 py-2.5 text-sm text-foreground placeholder:text-muted-foreground focus:border-primary focus:outline-none transition-colors" />
          <input type="password" required placeholder="Password" value={password} onChange={(e) => setPassword(e.target.value)}
            className="rounded-md border border-input bg-background px-3 py-2.5 text-sm text-foreground placeholder:text-muted-foreground focus:border-primary focus:outline-none transition-colors" />
          <Button disabled={loading || !!socialLoading} type="submit" className="tunevio-account-continue h-11 w-full">
            {loading ? "Signing in…" : "Sign in"} <ArrowRight aria-hidden="true" />
          </Button>
        </form>

        <div className="tunevio-account-social">
          <div className="tunevio-account-divider"><span />OR<span /></div>
          <AppleSignInButton variant="black" size="compact" className="w-full border border-border" onClick={() => onSocial("apple")} disabled={loading || !!socialLoading} aria-busy={socialLoading === "apple"} />
        </div>

        {failed && (
          <div className="mt-4 rounded-md border border-blood/40 bg-blood/10 p-3 text-center">
            <p role="alert" className="text-xs text-bone/80 mb-2">{failed}</p>
            <Link to="/forgot-password" className="font-cond tracking-[0.2em] text-xs uppercase text-blood hover:text-blood-glow transition-colors">
              Forgot password?
            </Link>
          </div>
        )}
        <div className="flex justify-between mt-5 text-xs text-bone/60">
          <Link to="/forgot-password" className="hover:text-blood transition-colors">Forgot password?</Link>
          <Link to="/signup" className="hover:text-blood transition-colors">Create account</Link>
        </div>
    </AccountScreen>
  );
}
