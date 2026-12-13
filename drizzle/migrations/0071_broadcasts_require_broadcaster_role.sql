DROP POLICY IF EXISTS "Hosts can create their broadcasts" ON public.broadcasts;

CREATE POLICY "Broadcasters can create their broadcasts"
ON public.broadcasts FOR INSERT TO authenticated
WITH CHECK (
  (select auth.uid()) = host_id
  AND (
    (select public.has_role((select auth.uid()), 'admin'::public.app_role))
    OR (select public.has_role((select auth.uid()), 'host'::public.app_role))
    OR (select public.has_role((select auth.uid()), 'artist'::public.app_role))
  )
  AND (
    COALESCE(playback_source->>'kind', '') <> 'external'
    OR (select public.has_role((select auth.uid()), 'artist'::public.app_role))
  )
);