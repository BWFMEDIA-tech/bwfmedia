ALTER TABLE public.stream_platform_connections
  DROP CONSTRAINT IF EXISTS stream_platform_connections_platform_check;

ALTER TABLE public.stream_platform_connections
  ADD CONSTRAINT stream_platform_connections_platform_check
  CHECK (platform IN ('twitch','youtube','facebook','kick','instagram','x'));

ALTER TABLE public.stream_platform_connections
  ADD COLUMN IF NOT EXISTS broadcast_id text,
  ADD COLUMN IF NOT EXISTS broadcast_title text;

ALTER TABLE public.stream_destinations
  ADD COLUMN IF NOT EXISTS egress_id text;

REVOKE INSERT, UPDATE, DELETE ON public.stream_destinations FROM authenticated;
GRANT SELECT ON public.stream_destinations TO authenticated;
GRANT ALL ON public.stream_destinations TO service_role;

DROP POLICY IF EXISTS sd_owner_all ON public.stream_destinations;
CREATE POLICY sd_owner_select ON public.stream_destinations
  FOR SELECT TO authenticated
  USING ((select auth.uid()) = user_id);