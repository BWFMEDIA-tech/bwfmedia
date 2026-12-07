ALTER TABLE public.videos ADD COLUMN IF NOT EXISTS is_published boolean NOT NULL DEFAULT true;
CREATE INDEX IF NOT EXISTS videos_user_id_idx ON public.videos (user_id);
ALTER TABLE public.videos ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS videos_public_read ON public.videos;
DROP POLICY IF EXISTS videos_signed_in_read ON public.videos;
CREATE POLICY videos_public_read ON public.videos FOR SELECT TO anon USING (is_published = true);
CREATE POLICY videos_signed_in_read ON public.videos FOR SELECT TO authenticated
  USING (is_published = true OR (select auth.uid()) = user_id OR (select public.has_role((select auth.uid()), 'admin'::public.app_role)));