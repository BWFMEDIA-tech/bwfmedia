-- Adds per-release qualified-stream totals to the label analytics function so
-- the command center can show real numbers against each release.
CREATE OR REPLACE FUNCTION public.get_label_stream_stats(_label_id uuid, _days integer DEFAULT 30)
RETURNS jsonb
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_days integer := LEAST(GREATEST(COALESCE(_days, 30), 7), 365);
  v_since timestamptz;
  v_prev_since timestamptz;
  v_bucket text;
  v_result jsonb;
BEGIN
  IF auth.uid() IS NULL THEN RAISE EXCEPTION 'Authentication required'; END IF;
  IF _label_id IS NULL OR NOT public.has_label_access(_label_id, auth.uid(), NULL) THEN
    RAISE EXCEPTION 'Forbidden';
  END IF;

  v_since := now() - make_interval(days => v_days);
  v_prev_since := v_since - make_interval(days => v_days);
  v_bucket := CASE WHEN v_days <= 62 THEN 'day' WHEN v_days <= 180 THEN 'week' ELSE 'month' END;

  WITH roster AS (
    SELECT la.artist_id
    FROM public.label_artists la
    WHERE la.label_id = _label_id AND la.status = 'active'
  ),
  current_events AS (
    SELECT e.id, e.track_id, e.artist_id, e.created_at, e.user_id, e.full_listen
    FROM public.stream_events e
    JOIN roster r ON r.artist_id = e.artist_id
    WHERE e.valid_stream = TRUE AND e.created_at >= v_since
  ),
  previous_events AS (
    SELECT e.id
    FROM public.stream_events e
    JOIN roster r ON r.artist_id = e.artist_id
    WHERE e.valid_stream = TRUE
      AND e.created_at >= v_prev_since
      AND e.created_at < v_since
  ),
  series AS (
    SELECT date_trunc(v_bucket, created_at)::date AS bucket, count(*)::bigint AS streams
    FROM current_events GROUP BY 1 ORDER BY 1
  ),
  by_artist AS (
    SELECT r.artist_id,
           count(e.id)::bigint AS streams,
           count(DISTINCT e.user_id)::bigint AS listeners
    FROM roster r
    LEFT JOIN current_events e ON e.artist_id = r.artist_id
    GROUP BY r.artist_id
  ),
  by_track AS (
    SELECT t.id, t.title, t.cover_url, t.artist_user_id,
           count(e.id)::bigint AS streams,
           count(e.id) FILTER (WHERE e.full_listen)::bigint AS full_listens
    FROM public.play_tracks t
    JOIN roster r ON r.artist_id = t.artist_user_id
    LEFT JOIN current_events e ON e.track_id = t.id
    GROUP BY t.id, t.title, t.cover_url, t.artist_user_id
  ),
  by_release AS (
    SELECT rt.release_id, count(e.id)::bigint AS streams
    FROM public.distribution_release_tracks rt
    JOIN public.distribution_releases dr ON dr.id = rt.release_id
    JOIN roster r ON r.artist_id = dr.user_id
    LEFT JOIN current_events e ON e.track_id = rt.published_track_id
    WHERE rt.published_track_id IS NOT NULL
    GROUP BY rt.release_id
  )
  SELECT jsonb_build_object(
    'days', v_days,
    'bucket', v_bucket,
    'totalStreams', (SELECT count(*)::bigint FROM current_events),
    'previousStreams', (SELECT count(*)::bigint FROM previous_events),
    'uniqueListeners', (SELECT count(DISTINCT user_id)::bigint FROM current_events),
    'fullListens', (SELECT count(*) FILTER (WHERE full_listen)::bigint FROM current_events),
    'series', COALESCE((SELECT jsonb_agg(jsonb_build_object('date', bucket, 'streams', streams) ORDER BY bucket) FROM series), '[]'::jsonb),
    'artists', COALESCE((SELECT jsonb_agg(jsonb_build_object('artist_id', artist_id, 'streams', streams, 'listeners', listeners) ORDER BY streams DESC) FROM by_artist), '[]'::jsonb),
    'tracks', COALESCE((SELECT jsonb_agg(jsonb_build_object('id', id, 'title', title, 'coverUrl', cover_url, 'artistId', artist_user_id, 'streams', streams, 'fullListens', full_listens) ORDER BY streams DESC) FROM (SELECT * FROM by_track ORDER BY streams DESC LIMIT 60) t), '[]'::jsonb),
    'releases', COALESCE((SELECT jsonb_agg(jsonb_build_object('releaseId', release_id, 'streams', streams) ORDER BY streams DESC) FROM by_release), '[]'::jsonb)
  ) INTO v_result;

  RETURN COALESCE(v_result, '{}'::jsonb);
END $$;

REVOKE ALL ON FUNCTION public.get_label_stream_stats(uuid, integer) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.get_label_stream_stats(uuid, integer) TO authenticated, service_role;
