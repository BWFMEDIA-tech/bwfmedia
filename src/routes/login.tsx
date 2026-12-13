import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import heroRapperVideo from "@/assets/hero-rapper.mp4.asset.json";
import { accountErrorMessage, safeAccountDestination } from "@/lib/account-access";
import { AppleSignInButton } from "@/components/auth/AppleSignInButton";
import { Button } from "@/components/ui/button";
import { finishAccountOAuth } from "@/lib/account-social";
import { signInAccountSocial } from "@/lib/account-native-social";

export const Route = createFileRoute("/login")({
  ssr: false,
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
        const destination = next ?? saved;
        if (destination) {
          await nav({ to: destination, replace: true });
          return;
        }
        nav({ to: "/home", replace: true });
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
      await nav({ to: outcome.destination, replace: true });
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
      let dest: "/stream-studio" | "/home" | "/artist-dashboard" = "/home";
      if (uid) {
        const { data: roles } = await supabase.from("user_roles").select("role").eq("user_id", uid);
        const list = (roles ?? []).map((r: { role: string }) => r.role);
        // Admins must use the dedicated /admin/login surface so admin sessions
        // never leak into the member-facing app. Reject here and redirect.
        if (list.includes("admin")) {
          await supabase.auth.signOut();
          toast.error("Admin accounts must sign in at /admin/login.");
          setLoading(false);
          return nav({ to: "/admin/login" });
        }
        if (list.includes("listener") && !list.includes("artist")) dest = "/home";
        // Artists do not get Stream Now / hosting tools — only hosts/managers
        // do. Send artist-only accounts to their dashboard, from which they
        // can join existing stages as guests.
        const isPrivileged = list.includes("manager") || list.includes("host");
        if (isPrivileged) dest = "/stream-studio";
        if (list.includes("artist") && !isPrivileged) dest = "/artist-dashboard";
      }
      await nav({ to: next ?? dest, replace: true });
    } catch {
      const message = accountErrorMessage({}, "signin");
      setFailed(message);
      toast.error(message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="relative min-h-screen bg-black text-bone flex items-center justify-center p-4 sm:p-6 overflow-hidden">
      <video
        className="absolute inset-0 w-full h-full object-cover opacity-40"
        src={heroRapperVideo.url}
        autoPlay
        muted
        loop
        playsInline
      />
      <div className="absolute inset-0 bg-gradient-to-b from-black/85 via-black/80 to-black" />
      <div
        className="absolute inset-0 opacity-40 pointer-events-none"
        style={{ background: "radial-gradient(60% 50% at 50% 30%, rgba(225,29,42,0.35), transparent 70%)" }}
      />

      <div className="relative z-10 w-full max-w-sm rounded-2xl border border-blood/30 bg-black/60 backdrop-blur-md p-4 sm:p-8">
        <div className="inline-flex w-fit items-center gap-2 rounded-full bg-blood/90 px-3 py-1 mb-5">
          <span className="h-1.5 w-1.5 rounded-full bg-white animate-pulse" />
          <span className="font-cond tracking-[0.3em] text-[10px] uppercase text-white font-bold">
            Tunevio
          </span>
        </div>
        <h1 className="font-display text-4xl uppercase text-bone leading-[0.9]">
          Sign
          <br />
          <span
            className="bg-clip-text text-transparent"
            style={{ backgroundImage: "var(--gradient-blood)" }}
          >
            In.
          </span>
        </h1>
        <p className="mt-3 mb-6 text-sm text-bone/60">Welcome back to the stage.</p>

        <AppleSignInButton size="compact" className="w-full" onClick={() => onSocial("apple")} disabled={loading || !!socialLoading} aria-busy={socialLoading === "apple"} />


        <div className="my-4 flex items-center gap-3">
          <span className="h-px flex-1 bg-border" />
          <span className="text-xs text-muted-foreground">or</span>
          <span className="h-px flex-1 bg-border" />
        </div>
        <form onSubmit={submit} className="flex flex-col gap-3">
          <input type="email" required placeholder="Email" value={email} onChange={(e) => setEmail(e.target.value)}
            className="rounded-md border border-white/10 bg-black/50 px-3 py-2.5 text-sm text-bone placeholder:text-bone/40 focus:border-blood/60 focus:outline-none transition-colors" />
          <input type="password" required placeholder="Password" value={password} onChange={(e) => setPassword(e.target.value)}
            className="rounded-md border border-white/10 bg-black/50 px-3 py-2.5 text-sm text-bone placeholder:text-bone/40 focus:border-blood/60 focus:outline-none transition-colors" />
          <Button disabled={loading || !!socialLoading} type="submit" className="h-11 w-full">
            {loading ? "Signing in…" : "Sign in"}
          </Button>
        </form>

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
      </div>
    </div>
  );
}
