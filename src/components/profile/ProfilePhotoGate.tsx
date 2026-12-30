import { useEffect, useState } from "react";
import { useRouterState } from "@tanstack/react-router";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { ProfilePhotoEditor } from "@/components/profile/ProfilePhotoEditor";
import { requiresSignupPhoto } from "@/lib/signup-photo";
import { useSaveProfilePhoto } from "./useSaveProfilePhoto";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/lib/auth-context";

// Pages people must still reach while their photo is missing.
const ALLOWED = ["/login", "/signup", "/auth", "/forgot-password", "/reset-password", "/admin", "/contact", "/help", "/privacy", "/terms", "/email"];

export function isPhotoGateExempt(pathname: string) {
  return ALLOWED.some((p) => pathname === p || pathname.startsWith(p + "/") || pathname.startsWith(p + "."));
}

/** Completes new registrations after verified sign-in; existing accounts retain access. */
export function ProfilePhotoGate() {
  const pathname = useRouterState({ select: (s) => s.location.pathname });
  const { user } = useAuth();
  const userId = user?.id ?? null;
  const createdAt = user?.created_at;
  const [completeUserId, setCompleteUserId] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    async function check() {
      if (!userId || !requiresSignupPhoto(createdAt, null)) return;
      const { data: profile } = await supabase.from("profiles").select("avatar_url").eq("id", userId).maybeSingle();
      if (cancelled) return;
      if (profile?.avatar_url?.trim()) setCompleteUserId(userId);
    }
    void check();
    return () => { cancelled = true; };
  }, [userId, createdAt]);

  if (!userId || !requiresSignupPhoto(createdAt, null) || completeUserId === userId || isPhotoGateExempt(pathname)) return null;
  return <PhotoCompletion key={userId} userId={userId} onDone={() => setCompleteUserId(userId)} />;
}

function PhotoCompletion({ userId, onDone }: { userId: string; onDone: () => void }) {
  const savePhoto = useSaveProfilePhoto();
  useEffect(() => { document.body.style.overflow = "hidden"; return () => { document.body.style.overflow = ""; }; }, []);

  async function save(photo: Blob) {
    await savePhoto(userId, photo);
    toast.success("Profile picture saved. Welcome to Tunevio!");
    onDone();
  }

  return (
    <div role="dialog" aria-modal="true" aria-labelledby="photo-gate-title" className="fixed inset-0 z-[200] overflow-y-auto bg-background">
      <div className="mx-auto flex min-h-full max-w-md flex-col items-center px-5 py-10 text-center">
        <h1 id="photo-gate-title" className="text-2xl font-bold text-foreground">Complete your TUNEVIO profile</h1>
        <p className="mt-2 text-sm text-muted-foreground">A profile picture is required for every new account. Record labels can use their logo.</p>

        <div className="mt-6 w-full"><ProfilePhotoEditor saveLabel="Save Profile Picture" onSave={save} /></div>

        <section className="mt-8 w-full border-t border-border pt-5 text-left">
          <h2 className="text-sm font-bold text-foreground">CREATE YOUR TUNEVIO PROFILE PICTURE</h2>
          <p className="mt-1 text-sm text-muted-foreground">Want to customize your profile picture? Use Phonto to add your artist name, personal branding, or text to your photograph before uploading it to Tunevio. It's optional.</p>
          <ol className="mt-3 list-decimal space-y-1 pl-5 text-sm text-muted-foreground">
            <li><a href="https://phonto.app/" target="_blank" rel="noopener noreferrer" className="text-primary underline">Download Phonto</a> (free, iPhone and Android).</li>
            <li>Open your photo, add text, then save it as a square picture.</li>
            <li>Come back here and upload the finished picture.</li>
          </ol>
          <p className="mt-3 text-xs text-muted-foreground">Phonto is a separate app and isn't connected to Tunevio.</p>
        </section>

        <Button type="button" variant="ghost" onClick={async () => { await supabase.auth.signOut(); window.location.assign("/login"); }} className="mt-6">Sign out</Button>
      </div>
    </div>
  );
}
