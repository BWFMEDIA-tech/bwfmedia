-- 1. Centralized qualified-stream definition
CREATE OR REPLACE FUNCTION public.is_qualified_stream(
  p_duration integer,
  p_valid boolean,
  p_suspicious boolean,
  p_env text
)
RETURNS boolean
LANGUAGE sql
IMMUTABLE
SET search_path TO 'public'
AS $function$
  SELECT COALESCE(p_duration, 0) >= 30
     AND COALESCE(p_valid, false) = true
     AND COALESCE(p_suspicious, false) = false
     AND p_env = 'live';
$function$;

GRANT EXECUTE ON FUNCTION public.is_qualified_stream(integer, boolean, boolean, text) TO anon, authenticated, service_role;

-- Partial indexes for fast qualified-stream aggregations
CREATE INDEX IF NOT EXISTS stream_events_qualified_artist_idx
  ON public.stream_events (artist_id, created_at DESC)
  WHERE duration_played_seconds >= 30
    AND valid_stream = true
    AND is_suspicious = false
    AND stream_environment = 'live';

CREATE INDEX IF NOT EXISTS stream_events_qualified_track_idx
  ON public.stream_events (track_id, created_at DESC)
  WHERE duration_played_seconds >= 30
    AND valid_stream = true
    AND is_suspicious = false
    AND stream_environment = 'live';

-- 2. Enrich trigger: exclude new artist self-plays and suspicious events from qualifying
CREATE OR REPLACE FUNCTION public.stream_events_enrich()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
DECLARE
  eng numeric(5,2) := 0;
  mult numeric(4,2) := 0.5;
  v_is_self_play boolean := false;
BEGIN
  IF NEW.artist_id IS NULL THEN
    SELECT artist_user_id INTO NEW.artist_id FROM public.play_tracks WHERE id = NEW.track_id;
  END IF;

  v_is_self_play := (NEW.user_id IS NOT NULL AND NEW.artist_id IS NOT NULL AND NEW.user_id = NEW.artist_id);

  NEW.valid_stream := COALESCE(NEW.duration_played_seconds, 0) >= 30
    AND NOT COALESCE(NEW.is_suspicious, false)
    AND NOT v_is_self_play;

  -- Engagement scoring (only qualified streams accrue weighted value)
  IF NEW.valid_stream THEN
    eng := eng + 1.0;
    IF NEW.full_listen THEN eng := eng + 0.2; END IF;
    IF NEW.liked       THEN eng := eng + 0.3; END IF;
    IF NEW.saved       THEN eng := eng + 0.3; END IF;
    IF NEW.shared      THEN eng := eng + 0.5; END IF;
  END IF;
  NEW.engagement_score := eng;

  -- Tier multiplier
  mult := CASE lower(COALESCE(NEW.user_tier, 'free'))
    WHEN 'premium'     THEN 1.0
    WHEN 'fan_premium' THEN 1.3
    WHEN 'student'     THEN 0.9
    ELSE 0.5
  END;
  NEW.user_multiplier := mult;

  NEW.weighted_value := CASE WHEN NEW.valid_stream THEN ROUND(mult * eng, 2) ELSE 0 END;

  RETURN NEW;
END $function$;

-- 3. Regular playback ingestion: credit canonical original track when playing an Arena mirror
CREATE OR REPLACE FUNCTION public.record_stream_event(
  p_track_id uuid,
  p_duration_played_seconds integer,
  p_full_listen boolean DEFAULT false,
  p_liked boolean DEFAULT false,
  p_saved boolean DEFAULT false,
  p_shared boolean DEFAULT false,
  p_client_session_id text DEFAULT NULL::text,
  p_metadata jsonb DEFAULT '{}'::jsonb
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
DECLARE
  v_uid uuid := auth.uid();
  v_tier text := 'free';
  v_duration integer;
  v_source_id uuid;
  v_canonical_track_id uuid;
  v_row public.stream_events%ROWTYPE;
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'Authentication required';
  END IF;

  SELECT source_track_id INTO v_source_id FROM public.play_tracks WHERE id = p_track_id;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Unknown track';
  END IF;

  v_canonical_track_id := p_track_id;
  IF v_source_id IS NOT NULL AND EXISTS (SELECT 1 FROM public.play_tracks WHERE id = v_source_id) THEN
    v_canonical_track_id := v_source_id;
  END IF;

  -- Tier is derived server-side; never trusted from the client.
  SELECT CASE
           WHEN s.status IN ('active','trialing') THEN 'premium'
           ELSE 'free'
         END
    INTO v_tier
    FROM public.subscriptions s
   WHERE s.user_id = v_uid
     AND s.status IN ('active','trialing')
   LIMIT 1;
  v_tier := COALESCE(v_tier, 'free');

  v_duration := LEAST(GREATEST(COALESCE(p_duration_played_seconds, 0), 0), 36000);

  INSERT INTO public.stream_events (
    user_id, track_id, duration_played_seconds, user_tier,
    full_listen, liked, saved, shared, client_session_id, metadata
  ) VALUES (
    v_uid, v_canonical_track_id, v_duration, v_tier,
    COALESCE(p_full_listen, false) AND v_duration >= 30,
    COALESCE(p_liked, false), COALESCE(p_saved, false), COALESCE(p_shared, false),
    p_client_session_id, COALESCE(p_metadata, '{}'::jsonb)
  )
  RETURNING * INTO v_row;

  RETURN jsonb_build_object(
    'id', v_row.id,
    'valid_stream', v_row.valid_stream,
    'duration_played_seconds', v_row.duration_played_seconds,
    'weighted_value', v_row.weighted_value
  );
END;
$function$;

-- 4. Progress update: return true only when row actually qualifies (not suspicious, not self-play)
CREATE OR REPLACE FUNCTION public.update_stream_playback_progress(
  p_event_id uuid,
  p_duration_played_seconds integer
)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
DECLARE
  v_event public.stream_events%ROWTYPE;
  v_duration integer;
  v_arena_id text;
  v_arena_status text;
  v_arena_updated timestamptz;
  v_stream_status text;
  v_qualified boolean := false;
BEGIN
  IF auth.uid() IS NULL THEN RAISE EXCEPTION 'Authentication required'; END IF;
  SELECT * INTO v_event FROM public.stream_events WHERE id = p_event_id AND user_id = auth.uid() FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Unknown playback'; END IF;

  v_duration := LEAST(
    GREATEST(COALESCE(p_duration_played_seconds, 0), 0),
    36000,
    GREATEST(0, FLOOR(EXTRACT(EPOCH FROM (clock_timestamp() - v_event.created_at)))::integer)
  );

  -- Arena room listens only progress while the room really played that song.
  IF v_event.metadata->>'source' = 'arena_room' THEN
    IF v_event.is_suspicious THEN RETURN false; END IF;
    v_arena_id := v_event.metadata->>'arena_track_id';
    IF v_arena_id IS NULL OR v_arena_id !~ '^[0-9a-fA-F-]{36}$' THEN RETURN false; END IF;
    SELECT t.status, t.updated_at, s.status INTO v_arena_status, v_arena_updated, v_stream_status
      FROM public.play_tracks t JOIN public.streams s ON s.id = t.stream_id
     WHERE t.id = v_arena_id::uuid AND t.stream_id::text = v_event.metadata->>'stream_id';
    IF NOT FOUND THEN RETURN false; END IF;
    IF NOT ((v_arena_status = 'playing' AND v_stream_status = 'live')
            OR v_arena_updated >= v_event.created_at + interval '30 seconds') THEN
      RETURN false;
    END IF;
    IF v_event.duration_played_seconds < 30 AND v_duration >= 30 THEN
      UPDATE public.play_tracks SET play_count = COALESCE(play_count, 0) + 1 WHERE id = v_event.track_id;
    END IF;
  END IF;

  UPDATE public.stream_events
     SET duration_played_seconds = GREATEST(duration_played_seconds, v_duration)
   WHERE id = v_event.id
  RETURNING public.is_qualified_stream(duration_played_seconds, valid_stream, is_suspicious, stream_environment)
    INTO v_qualified;

  RETURN COALESCE(v_qualified, false);
END;
$function$;

-- 5. Centralized server-side aggregate RPCs (with Arena mirror roll-up via source_track_id)
CREATE OR REPLACE FUNCTION public.get_qualified_stream_counts_by_track(
  p_track_ids uuid[] DEFAULT NULL,
  p_days integer DEFAULT NULL
)
RETURNS TABLE(track_id uuid, stream_count bigint)
LANGUAGE sql
STABLE SECURITY DEFINER
SET search_path TO 'public'
AS $function$
  SELECT COALESCE(pt.source_track_id, e.track_id) AS track_id,
         count(*)::bigint AS stream_count
    FROM public.stream_events e
    LEFT JOIN public.play_tracks pt ON pt.id = e.track_id
   WHERE public.is_qualified_stream(e.duration_played_seconds, e.valid_stream, e.is_suspicious, e.stream_environment)
     AND (p_days IS NULL OR e.created_at >= now() - make_interval(days => p_days))
     AND (p_track_ids IS NULL OR COALESCE(pt.source_track_id, e.track_id) = ANY(p_track_ids))
   GROUP BY COALESCE(pt.source_track_id, e.track_id);
$function$;

REVOKE EXECUTE ON FUNCTION public.get_qualified_stream_counts_by_track(uuid[], integer) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.get_qualified_stream_counts_by_track(uuid[], integer) TO service_role;

CREATE OR REPLACE FUNCTION public.get_qualified_stream_counts_by_artist(
  p_artist_ids uuid[] DEFAULT NULL,
  p_days integer DEFAULT NULL
)
RETURNS TABLE(artist_id uuid, stream_count bigint, unique_listeners bigint)
LANGUAGE sql
STABLE SECURITY DEFINER
SET search_path TO 'public'
AS $function$
  SELECT e.artist_id,
         count(*)::bigint AS stream_count,
         count(DISTINCT e.user_id) FILTER (WHERE e.user_id IS NOT NULL AND e.user_id <> e.artist_id)::bigint AS unique_listeners
    FROM public.stream_events e
   WHERE e.artist_id IS NOT NULL
     AND public.is_qualified_stream(e.duration_played_seconds, e.valid_stream, e.is_suspicious, e.stream_environment)
     AND (p_days IS NULL OR e.created_at >= now() - make_interval(days => p_days))
     AND (p_artist_ids IS NULL OR e.artist_id = ANY(p_artist_ids))
   GROUP BY e.artist_id;
$function$;

REVOKE EXECUTE ON FUNCTION public.get_qualified_stream_counts_by_artist(uuid[], integer) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.get_qualified_stream_counts_by_artist(uuid[], integer) TO service_role;

CREATE OR REPLACE FUNCTION public.get_my_track_stream_counts()
RETURNS TABLE(track_id uuid, stream_count bigint)
LANGUAGE sql
STABLE SECURITY DEFINER
SET search_path TO 'public'
AS $function$
  SELECT COALESCE(pt.source_track_id, e.track_id) AS track_id,
         count(*)::bigint AS stream_count
    FROM public.stream_events e
    LEFT JOIN public.play_tracks pt ON pt.id = e.track_id
   WHERE auth.uid() IS NOT NULL
     AND e.artist_id = auth.uid()
     AND public.is_qualified_stream(e.duration_played_seconds, e.valid_stream, e.is_suspicious, e.stream_environment)
   GROUP BY COALESCE(pt.source_track_id, e.track_id);
$function$;

REVOKE EXECUTE ON FUNCTION public.get_my_track_stream_counts() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.get_my_track_stream_counts() TO authenticated, service_role;

-- 6. Royalties: use centralized qualified-stream rule
CREATE OR REPLACE FUNCTION public.calculate_artist_royalties(_month date DEFAULT NULL::date)
RETURNS TABLE(artists_paid integer, total_payout_cents bigint)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
DECLARE
  m date := COALESCE(_month, public.month_bucket(now()));
  pool public.revenue_pools%ROWTYPE;
  total_weighted numeric(14,2);
  artist_pool bigint;
BEGIN
  -- Ensure pool is computed
  SELECT * INTO pool FROM public.calculate_monthly_revenue_pool(m);
  artist_pool := COALESCE(pool.artist_pool_cents, 0);

  SELECT COALESCE(SUM(weighted_value), 0) INTO total_weighted
    FROM public.stream_events
   WHERE artist_id IS NOT NULL
     AND public.is_qualified_stream(duration_played_seconds, valid_stream, is_suspicious, stream_environment)
     AND public.month_bucket(created_at) = m;

  IF total_weighted <= 0 OR artist_pool <= 0 THEN
    RETURN QUERY SELECT 0, 0::bigint;
    RETURN;
  END IF;

  WITH per_artist AS (
    SELECT artist_id,
           SUM(weighted_value)::numeric(14,2) AS wstreams,
           COUNT(*)::bigint AS raw
      FROM public.stream_events
     WHERE artist_id IS NOT NULL
       AND public.is_qualified_stream(duration_played_seconds, valid_stream, is_suspicious, stream_environment)
       AND public.month_bucket(created_at) = m
     GROUP BY artist_id
  ),
  upserted AS (
    INSERT INTO public.artist_royalties(
      artist_id, month, weighted_streams, raw_streams,
      share_pct, artist_pool_cents, payout_amount_cents, status
    )
    SELECT a.artist_id,
           m,
           a.wstreams,
           a.raw,
           ROUND((a.wstreams / total_weighted) * 100, 4),
           artist_pool,
           FLOOR((a.wstreams / total_weighted) * artist_pool)::bigint,
           'pending'
      FROM per_artist a
    ON CONFLICT (artist_id, month) DO UPDATE SET
      weighted_streams    = EXCLUDED.weighted_streams,
      raw_streams         = EXCLUDED.raw_streams,
      share_pct           = EXCLUDED.share_pct,
      artist_pool_cents   = EXCLUDED.artist_pool_cents,
      payout_amount_cents = CASE
        WHEN artist_royalties.status = 'paid' THEN artist_royalties.payout_amount_cents
        ELSE EXCLUDED.payout_amount_cents
      END,
      updated_at = now()
    RETURNING payout_amount_cents
  )
  SELECT COUNT(*)::int, COALESCE(SUM(payout_amount_cents), 0)::bigint
    INTO artists_paid, total_payout_cents
    FROM upserted;

  RETURN QUERY SELECT artists_paid, total_payout_cents;
END $function$;

-- 7. Artist earnings summary: use centralized qualified-stream rule
CREATE OR REPLACE FUNCTION public.get_artist_earnings_summary(_artist_id uuid)
RETURNS jsonb
LANGUAGE plpgsql
STABLE SECURITY DEFINER
SET search_path TO 'public'
AS $function$
DECLARE
  approved_cents bigint;
  pending_cents bigint;
  paid_cents bigint;
  requested_cents bigint;
  weighted_total numeric(14,2);
  raw_total bigint;
  current_m date := public.month_bucket(now());
  this_month_estimate bigint;
BEGIN
  IF _artist_id IS NULL THEN RETURN '{}'::jsonb; END IF;

  SELECT
    COALESCE(SUM(payout_amount_cents) FILTER (WHERE status='approved'),0),
    COALESCE(SUM(payout_amount_cents) FILTER (WHERE status='pending'),0),
    COALESCE(SUM(payout_amount_cents) FILTER (WHERE status='paid'),0)
  INTO approved_cents, pending_cents, paid_cents
  FROM public.artist_royalties WHERE artist_id = _artist_id;

  SELECT COALESCE(SUM(amount_cents),0)
    INTO requested_cents
    FROM public.payout_requests
   WHERE user_id = _artist_id AND status IN ('queued','processing');

  SELECT COALESCE(SUM(weighted_value),0)::numeric(14,2), COUNT(*)
    INTO weighted_total, raw_total
    FROM public.stream_events
   WHERE artist_id = _artist_id
     AND public.is_qualified_stream(duration_played_seconds, valid_stream, is_suspicious, stream_environment);

  SELECT COALESCE(payout_amount_cents,0) INTO this_month_estimate
    FROM public.artist_royalties
   WHERE artist_id = _artist_id AND month = current_m;

  RETURN jsonb_build_object(
    'lifetime_weighted_streams', weighted_total,
    'lifetime_raw_streams', raw_total,
    'pending_cents', pending_cents,
    'approved_cents', approved_cents,
    'paid_cents', paid_cents,
    'requested_cents', requested_cents,
    'available_cents', GREATEST(approved_cents - requested_cents, 0),
    'estimated_this_month_cents', COALESCE(this_month_estimate, 0)
  );
END $function$;

-- 8. Certifications: use centralized qualified-stream rule
CREATE OR REPLACE FUNCTION public.get_certification_streams(_artist_id uuid)
RETURNS bigint
LANGUAGE plpgsql
STABLE SECURITY DEFINER
SET search_path TO 'public'
AS $function$
BEGIN
  IF auth.role() <> 'service_role' AND (auth.uid() IS NULL OR (auth.uid() <> _artist_id AND NOT public.has_role(auth.uid(), 'admin'))) THEN
    RAISE EXCEPTION 'Not allowed';
  END IF;
  RETURN (
    SELECT count(*)
      FROM public.stream_events
     WHERE artist_id = _artist_id
       AND public.is_qualified_stream(duration_played_seconds, valid_stream, is_suspicious, stream_environment)
  );
END; $function$;

-- 9. Artist streaming analytics: unified rule, Arena mirror attribution, All-Time + 7/30/90d
CREATE OR REPLACE FUNCTION public.get_my_streaming_analytics(p_days integer DEFAULT 30)
RETURNS jsonb
LANGUAGE plpgsql
STABLE SECURITY DEFINER
SET search_path TO 'public'
AS $function$
DECLARE
  v_user_id uuid := auth.uid();
  v_all_time boolean := (p_days = 0);
  v_days integer := CASE WHEN p_days = 0 THEN 0 ELSE LEAST(GREATEST(COALESCE(p_days, 30), 7), 365) END;
  v_since timestamptz := CASE WHEN p_days = 0 THEN NULL ELSE now() - make_interval(days => LEAST(GREATEST(COALESCE(p_days, 30), 7), 365)) END;
  v_result jsonb;
BEGIN
  IF v_user_id IS NULL THEN
    RAISE EXCEPTION 'Authentication required';
  END IF;

  IF NOT COALESCE(public.has_entitlement(v_user_id, 'analytics_advanced'), false) THEN
    RAISE EXCEPTION 'Artist Pro or Label Plan required' USING ERRCODE = '42501';
  END IF;

  WITH qualified_all AS (
    SELECT
      e.id,
      COALESCE(pt.source_track_id, e.track_id) AS canonical_track_id,
      e.user_id,
      e.created_at,
      e.duration_played_seconds,
      e.full_listen,
      COALESCE(NULLIF(e.metadata->>'country', ''), NULLIF(e.metadata->>'country_name', ''), 'Unknown') AS country,
      COALESCE(NULLIF(e.metadata->>'city', ''), 'Unknown') AS city,
      COALESCE(NULLIF(e.metadata->>'region', ''), NULLIF(e.metadata->>'continent', ''), 'Unknown') AS region
    FROM public.stream_events e
    LEFT JOIN public.play_tracks pt ON pt.id = e.track_id
    WHERE e.artist_id = v_user_id
      AND public.is_qualified_stream(e.duration_played_seconds, e.valid_stream, e.is_suspicious, e.stream_environment)
  ),
  own_events AS (
    SELECT * FROM qualified_all
    WHERE v_all_time OR created_at >= v_since
  ),
  all_time_agg AS (
    SELECT
      count(*)::bigint AS total_streams,
      count(DISTINCT user_id)::bigint AS unique_listeners,
      count(DISTINCT NULLIF(country, 'Unknown'))::bigint AS countries
    FROM qualified_all
  ),
  period_agg AS (
    SELECT
      count(*)::bigint AS total_streams,
      count(DISTINCT user_id)::bigint AS unique_listeners,
      count(DISTINCT NULLIF(country, 'Unknown'))::bigint AS countries
    FROM own_events
  ),
  daily AS (
    SELECT date_trunc('day', created_at)::date AS day, count(*)::bigint AS streams
    FROM own_events GROUP BY 1 ORDER BY 1
  ),
  countries AS (
    SELECT country, count(*)::bigint AS streams, count(DISTINCT user_id)::bigint AS listeners
    FROM own_events GROUP BY country ORDER BY streams DESC, country LIMIT 20
  ),
  cities AS (
    SELECT city, country, count(*)::bigint AS streams
    FROM own_events WHERE city <> 'Unknown'
    GROUP BY city, country ORDER BY streams DESC, city LIMIT 20
  ),
  regions AS (
    SELECT region, count(*)::bigint AS streams
    FROM own_events GROUP BY region ORDER BY streams DESC, region LIMIT 12
  ),
  tracks AS (
    SELECT
      t.id,
      t.title,
      t.cover_url,
      COALESCE(t.play_count, 0)::bigint AS plays,
      count(e.id)::bigint AS streams,
      count(DISTINCT e.user_id)::bigint AS listeners,
      count(e.id) FILTER (WHERE e.full_listen)::bigint AS full_listens
    FROM public.play_tracks t
    LEFT JOIN own_events e ON e.canonical_track_id = t.id
    WHERE t.artist_user_id = v_user_id
      AND t.source_track_id IS NULL
    GROUP BY t.id, t.title, t.cover_url, t.play_count
    ORDER BY streams DESC, plays DESC, t.title
    LIMIT 20
  ),
  top_country AS (SELECT country, streams FROM countries WHERE country <> 'Unknown' ORDER BY streams DESC LIMIT 1),
  top_city AS (SELECT city, country, streams FROM cities ORDER BY streams DESC LIMIT 1),
  top_track AS (SELECT title, streams FROM tracks WHERE streams > 0 ORDER BY streams DESC LIMIT 1)
  SELECT jsonb_build_object(
    'rangeDays', v_days,
    'summary', jsonb_build_object(
      'totalStreams', p.total_streams,
      'periodStreams', p.total_streams,
      'allTimeStreams', a.total_streams,
      'uniqueListeners', p.unique_listeners,
      'allTimeUniqueListeners', a.unique_listeners,
      'countries', p.countries,
      'allTimeCountries', a.countries,
      'topCountry', COALESCE((SELECT jsonb_build_object('name', country, 'streams', streams) FROM top_country), 'null'::jsonb),
      'topCity', COALESCE((SELECT jsonb_build_object('name', city, 'country', country, 'streams', streams) FROM top_city), 'null'::jsonb),
      'topTrack', COALESCE((SELECT jsonb_build_object('name', title, 'streams', streams) FROM top_track), 'null'::jsonb)
    ),
    'daily', COALESCE((SELECT jsonb_agg(jsonb_build_object('date', day, 'streams', streams) ORDER BY day) FROM daily), '[]'::jsonb),
    'countries', COALESCE((SELECT jsonb_agg(jsonb_build_object('name', country, 'streams', streams, 'listeners', listeners) ORDER BY streams DESC) FROM countries), '[]'::jsonb),
    'cities', COALESCE((SELECT jsonb_agg(jsonb_build_object('name', city, 'country', country, 'streams', streams) ORDER BY streams DESC) FROM cities), '[]'::jsonb),
    'regions', COALESCE((SELECT jsonb_agg(jsonb_build_object('name', region, 'streams', streams) ORDER BY streams DESC) FROM regions), '[]'::jsonb),
    'tracks', COALESCE((SELECT jsonb_agg(jsonb_build_object('id', id, 'title', title, 'coverUrl', cover_url, 'streams', streams, 'plays', plays, 'listeners', listeners, 'fullListens', full_listens) ORDER BY streams DESC, plays DESC) FROM tracks), '[]'::jsonb)
  ) INTO v_result
  FROM all_time_agg a, period_agg p;

  RETURN COALESCE(v_result, '{}'::jsonb);
END;
$function$;

-- 10. Label stream stats: unified rule, Arena mirror attribution, All-Time + 7/30/90d
CREATE OR REPLACE FUNCTION public.get_label_stream_stats(_label_id uuid, _days integer DEFAULT 30)
RETURNS jsonb
LANGUAGE plpgsql
STABLE SECURITY DEFINER
SET search_path TO 'public'
AS $function$
DECLARE
  v_all_time boolean := (_days = 0);
  v_days integer := CASE WHEN _days = 0 THEN 0 ELSE LEAST(GREATEST(COALESCE(_days, 30), 7), 365) END;
  v_since timestamptz;
  v_prev_since timestamptz;
  v_bucket text;
  v_result jsonb;
BEGIN
  IF auth.uid() IS NULL THEN RAISE EXCEPTION 'Authentication required'; END IF;
  IF _label_id IS NULL OR NOT public.has_label_access(_label_id, auth.uid(), NULL) THEN
    RAISE EXCEPTION 'Forbidden';
  END IF;

  IF NOT v_all_time THEN
    v_since := now() - make_interval(days => v_days);
    v_prev_since := v_since - make_interval(days => v_days);
  END IF;
  v_bucket := CASE WHEN v_all_time THEN 'month' WHEN v_days <= 62 THEN 'day' WHEN v_days <= 180 THEN 'week' ELSE 'month' END;

  WITH roster AS (
    SELECT la.artist_id
    FROM public.label_artists la
    WHERE la.label_id = _label_id AND la.status = 'active'
  ),
  qualified_all AS (
    SELECT e.id,
           COALESCE(pt.source_track_id, e.track_id) AS canonical_track_id,
           e.artist_id,
           e.created_at,
           e.user_id,
           e.full_listen
    FROM public.stream_events e
    JOIN roster r ON r.artist_id = e.artist_id
    LEFT JOIN public.play_tracks pt ON pt.id = e.track_id
    WHERE public.is_qualified_stream(e.duration_played_seconds, e.valid_stream, e.is_suspicious, e.stream_environment)
  ),
  current_events AS (
    SELECT * FROM qualified_all
    WHERE v_all_time OR created_at >= v_since
  ),
  previous_events AS (
    SELECT id FROM qualified_all
    WHERE NOT v_all_time AND created_at >= v_prev_since AND created_at < v_since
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
           COALESCE(t.play_count, 0)::bigint AS plays,
           count(e.id)::bigint AS streams,
           count(e.id) FILTER (WHERE e.full_listen)::bigint AS full_listens
    FROM public.play_tracks t
    JOIN roster r ON r.artist_id = t.artist_user_id
    LEFT JOIN current_events e ON e.canonical_track_id = t.id
    WHERE t.source_track_id IS NULL
    GROUP BY t.id, t.title, t.cover_url, t.artist_user_id, t.play_count
  ),
  by_release AS (
    SELECT rt.release_id, count(e.id)::bigint AS streams
    FROM public.distribution_release_tracks rt
    JOIN public.distribution_releases dr ON dr.id = rt.release_id
    JOIN roster r ON r.artist_id = dr.user_id
    LEFT JOIN current_events e ON e.canonical_track_id = rt.published_track_id
    WHERE rt.published_track_id IS NOT NULL
    GROUP BY rt.release_id
  )
  SELECT jsonb_build_object(
    'days', v_days,
    'bucket', v_bucket,
    'totalStreams', (SELECT count(*)::bigint FROM current_events),
    'allTimeStreams', (SELECT count(*)::bigint FROM qualified_all),
    'previousStreams', (SELECT count(*)::bigint FROM previous_events),
    'uniqueListeners', (SELECT count(DISTINCT user_id)::bigint FROM current_events),
    'fullListens', (SELECT count(*) FILTER (WHERE full_listen)::bigint FROM current_events),
    'series', COALESCE((SELECT jsonb_agg(jsonb_build_object('date', bucket, 'streams', streams) ORDER BY bucket) FROM series), '[]'::jsonb),
    'artists', COALESCE((SELECT jsonb_agg(jsonb_build_object('artist_id', artist_id, 'streams', streams, 'listeners', listeners) ORDER BY streams DESC) FROM by_artist), '[]'::jsonb),
    'tracks', COALESCE((SELECT jsonb_agg(jsonb_build_object('id', id, 'title', title, 'coverUrl', cover_url, 'artistId', artist_user_id, 'streams', streams, 'plays', plays, 'fullListens', full_listens) ORDER BY streams DESC, plays DESC) FROM (SELECT * FROM by_track ORDER BY streams DESC, plays DESC LIMIT 60) t), '[]'::jsonb),
    'releases', COALESCE((SELECT jsonb_agg(jsonb_build_object('releaseId', release_id, 'streams', streams) ORDER BY streams DESC) FROM by_release), '[]'::jsonb)
  ) INTO v_result;

  RETURN COALESCE(v_result, '{}'::jsonb);
END $function$;