CREATE OR REPLACE FUNCTION public.video_is_public(_is_published boolean, _review_status text)
RETURNS boolean
LANGUAGE sql
IMMUTABLE
SET search_path = public
AS $$
  SELECT coalesce(_is_published, false) AND coalesce(_review_status, '') = 'approved'
$$;

COMMENT ON FUNCTION public.video_is_public(boolean, text) IS
  'Single rule for which videos are public: published and approved. Used by the videos read policies; app readers apply the same two filters.';

GRANT EXECUTE ON FUNCTION public.video_is_public(boolean, text) TO anon, authenticated, service_role;

ALTER POLICY "videos_public_read" ON public.videos
  USING (public.video_is_public(is_published, review_status));

ALTER POLICY "videos_signed_in_read" ON public.videos
  USING (
    public.video_is_public(is_published, review_status)
    OR (SELECT auth.uid()) = user_id
    OR (SELECT public.has_role((SELECT auth.uid()), 'admin'::public.app_role))
  );