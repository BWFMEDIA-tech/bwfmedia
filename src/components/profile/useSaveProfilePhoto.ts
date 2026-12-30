import { supabase } from "@/integrations/supabase/client";
import { useR2Upload } from "@/lib/storage/upload-client";

/** Uses the existing authenticated permanent-media pipeline, never a public signup upload. */
export function useSaveProfilePhoto() {
  const upload = useR2Upload();
  return async (userId: string, photo: Blob) => {
    const file = new File([photo], photo.type === "image/webp" ? "profile.webp" : "profile.jpg", { type: photo.type });
    const saved = await upload("avatars", file);
    const { data, error } = await supabase.from("profiles").update({ avatar_url: saved.reference }).eq("id", userId).select("id").single();
    if (error || !data) throw new Error("Couldn't save your profile picture. Please try again.");
    window.dispatchEvent(new Event("tunevio:profile-updated"));
  };
}