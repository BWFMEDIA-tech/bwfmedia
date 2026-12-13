import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { AccountScreen } from "@/components/auth/AccountScreen";

export const Route = createFileRoute("/reset-password")({
  head: () => ({ meta: [{ title: "Set new password — Tunevio" },
{ name: "description", content: "Tunevio reset password. Music, artists and account information." },
{ property: "og:title", content: "Set new password — Tunevio" },
{ property: "og:description", content: "Tunevio reset password. Music, artists and account information." },
{ property: "og:type", content: "website" },
{ name: "twitter:card", content: "summary_large_image" }] }),
  component: ResetPage,
});

function ResetPage() {
  const nav = useNavigate();
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    const { error } = await supabase.auth.updateUser({ password });
    setLoading(false);
    if (error) {
      const msg = error.message?.toLowerCase() ?? "";
      if (msg.includes("weak") || msg.includes("pwned") || msg.includes("compromised")) {
        return toast.error(
          "This password has been found in a data breach. Please choose a stronger, unique password (try 12+ characters with mixed case, numbers, and symbols).",
          { duration: 8000 },
        );
      }
      if (msg.includes("same") || msg.includes("different from the old")) {
        return toast.error("New password must be different from your previous password.");
      }
      if (msg.includes("session") || msg.includes("expired") || msg.includes("invalid")) {
        return toast.error("Your reset link has expired. Request a new one from the forgot-password page.");
      }
      return toast.error(error.message);
    }
    toast.success("Password updated");
    // Send users to a destination that matches their role. Artists/listeners
    // must not land on /stream-studio — that surface is host/admin only.
    const { data: sessionData } = await supabase.auth.getSession();
    const uid = sessionData.session?.user?.id;
    if (uid) {
      const { data: roles } = await supabase.from("user_roles").select("role").eq("user_id", uid);
      const list = (roles ?? []).map((r: any) => r.role);
      const isPrivileged = list.includes("admin") || list.includes("manager") || list.includes("host");
      if (!isPrivileged && list.includes("artist")) return nav({ to: "/artist-dashboard" });
      if (!isPrivileged) return nav({ to: "/" });
    }
    nav({ to: "/stream-studio" });
  };
  return (
    <AccountScreen>
        <h1 className="font-display text-4xl uppercase text-bone leading-[0.9]">
          New
          <br />
          <span
            className="bg-clip-text text-transparent"
            style={{ backgroundImage: "var(--gradient-blood)" }}
          >
            Password.
          </span>
        </h1>
        <p className="mt-3 mb-6 text-sm text-bone/60">
          Use 8+ characters. Avoid common or breached passwords.
        </p>

        <form onSubmit={submit} className="flex flex-col gap-3">
          <input
            type="password"
            required
            minLength={8}
            placeholder="New password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            className="rounded-md border border-white/10 bg-black/50 px-3 py-2.5 text-sm text-bone placeholder:text-bone/40 focus:border-blood/60 focus:outline-none transition-colors"
          />
          <button
            disabled={loading}
            className="rounded-md bg-blood text-white py-3 font-cond font-bold tracking-[0.2em] text-xs uppercase hover:bg-blood-glow transition-colors disabled:opacity-50"
          >
            {loading ? "Updating…" : "Update password"}
          </button>
        </form>

        <div className="mt-5 text-xs text-bone/60 text-center">
          <Link to="/login" className="text-blood hover:text-blood-glow transition-colors">
            Back to sign in
          </Link>
        </div>
    </AccountScreen>
  );
}
