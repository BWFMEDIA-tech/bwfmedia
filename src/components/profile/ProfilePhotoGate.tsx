import { useEffect, useState } from "react";
import { useRouterState } from "@tanstack/react-router";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { ProfilePhotoEditor } from "@/components/profile/ProfilePhotoEditor";
import { profilePhotoPath } from "@/lib/profile-photo";

// Pages people must still reach while their photo is missing.
const ALLOWED = ["/login", "/signup", "/auth", "/forgot-password", "/reset-password", "/admin", "/contact", "/help", "/privacy", "/terms", "/email"];

export function isPhotoGateExempt(pathname: string) {
  return ALLOWED.some((p) => pathname === p || pathname.startsWith(p + "/") || pathname.startsWith(p + "."));
}

/** Blocks signed-in, non-admin accounts without a profile photo until they upload one. Guests are never blocked. */
export function ProfilePhotoGate() {
  const pathname = useRouterState({ select: (s) => s.location.pathname });
  const [userId, setUserId] = useState<string | null>(null);
  const [needsPhoto, setNeedsPhoto] = useState(false);

  useEffect(() => {
    let cancelled = false;
    async function check(uid: string | null) {
      setUserId(uid);
      if (!uid) { setNeedsPhoto(false); return; }
      const [{ data: profile }, { data: isAdmin }] = await Promise.all([
        supabase.from("profiles").select("avatar_url").eq("id", uid).maybeSingle(),
        supabase.rpc("has_role", { _user_id: uid, _role: "admin" }),
      ]);
      if (cancelled) return;
      setNeedsPhoto(!isAdmin && !(profile?.avatar_url ?? "").trim());
    }
    void supabase.auth.getUser().then(({ data }) => check(data.user?.id ?? null));
    const { data: sub } = supabase.auth.onAuthStateChange((event, session) => {
      if (event === "SIGNED_IN" || event === "SIGNED_OUT" || event === "USER_UPDATED") void check(session?.user?.id ?? null);
    });
    return () => { cancelled = true; sub.subscription.unsubscribe(); };
  }, []);

  if (!userId || !needsPhoto || isPhotoGateExempt(pathname)) return null;
  return <PhotoCompletion userId={userId} onDone={() => setNeedsPhoto(false)} />;
}

function PhotoCompletion({ userId, onDone }: { userId: string; onDone: () => void }) {
  useEffect(() => { document.body.style.overflow = "hidden"; return () => { document.body.style.overflow = ""; }; }, []);

  async function save(photo: Blob) {
    const path = profilePhotoPath(userId, photo);
    const { error } = await supabase.storage.from("avatars").upload(path, photo, { contentType: photo.type });
    if (error) throw error;
    const url = supabase.storage.from("avatars").getPublicUrl(path).data.publicUrl + `?v=${Date.now()}`;
    const { error: upErr } = await supabase.from("profiles").update({ avatar_url: url }).eq("id", userId);
    if (upErr) throw upErr;
    toast.success("Profile picture saved. Welcome to Tunevio!");
    onDone();
  }

  return (
    <div role="dialog" aria-modal="true" aria-labelledby="photo-gate-title" className="fixed inset-0 z-[200] overflow-y-auto bg-black/95 backdrop-blur-md">
      <div className="mx-auto flex min-h-full max-w-md flex-col items-center px-5 py-10 text-center">
        <h1 id="photo-gate-title" className="text-2xl font-black tracking-tight text-white">LET THE WORLD SEE WHO YOU ARE.</h1>
        <p className="mt-2 text-sm text-zinc-300">Upload your profile picture to complete your Tunevio account. Whether you're an artist, listener, DJ, or host, your profile picture helps the community recognize you.</p>

        <div className="mt-6 w-full"><ProfilePhotoEditor saveLabel="Save Profile Picture" onSave={save} /></div>

        <section className="mt-8 w-full rounded-2xl border border-zinc-800 bg-zinc-950 p-5 text-left">
          <h2 className="text-sm font-bold tracking-wide text-white">CREATE YOUR TUNEVIO PROFILE PICTURE</h2>
          <p className="mt-1 text-sm text-zinc-400">Want to customize your profile picture? Use Phonto to add your artist name, personal branding, or text to your photograph before uploading it to Tunevio. It's optional.</p>
          <ol className="mt-3 list-decimal space-y-1 pl-5 text-sm text-zinc-300">
            <li><a href="https://phonto.app/" target="_blank" rel="noopener noreferrer" className="text-cyan-400 underline">Download Phonto</a> (free, iPhone and Android).</li>
            <li>Open your photo, add text, then save it as a square picture.</li>
            <li>Come back here and upload the finished picture.</li>
          </ol>
          <p className="mt-3 text-xs text-zinc-500">Phonto is a separate app and isn't connected to Tunevio.</p>
        </section>

        <button type="button" onClick={async () => { await supabase.auth.signOut(); window.location.assign("/login"); }} className="mt-6 text-xs text-zinc-500 underline">Sign out</button>
      </div>
    </div>
  );
}
