REVOKE ALL ON public.stream_destinations FROM PUBLIC, anon, authenticated;
GRANT SELECT ON public.stream_destinations TO authenticated;
GRANT ALL ON public.stream_destinations TO service_role;

REVOKE ALL ON public.stream_platform_credentials FROM PUBLIC, anon, authenticated;
GRANT ALL ON public.stream_platform_credentials TO service_role;