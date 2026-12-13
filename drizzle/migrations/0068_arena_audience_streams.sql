CREATE OR REPLACE FUNCTION public.start_arena_audience_stream(
  p_arena_track_id uuid,
  p_client_session_id text DEFAULT NULL,
  p_metadata jsonb DEFAULT '{}'::jsonb
) RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
DECLARE
  v_uid uuid := auth.uid();
  v_track public.play_tracks%ROWTYPE;
  v_host uuid;
  v_status text;
  v_credit uuid;
  v_credit_artist uuid;
  v_existing uuid;
  v_event jsonb;
BEGIN
  IF v_uid IS NULL THEN RAISE EXCEPTION 'Authentication required'; END IF;

  SELECT * INTO v_track FROM public.play_tracks WHERE id = p_arena_track_id;
  IF NOT FOUND OR v_track.status <> 'playing' THEN RETURN NULL; END IF;

  SELECT host_id, status INTO v_host, v_status FROM public.streams WHERE id = v_track.stream_id;
  IF v_status IS DISTINCT FROM 'live' THEN RETURN NULL; END IF;

  -- The room host and the song's own artist never earn a stream from a room play.
  IF v_uid = v_host OR v_uid = v_track.artist_user_id THEN RETURN NULL; END IF;

  -- Credit the artist's original song when the room row points at one.
  v_credit := v_track.id;
  IF v_track.source_track_id IS NOT NULL THEN
    SELECT artist_user_id INTO v_credit_artist FROM public.play_tracks WHERE id = v_track.source_track_id;
    IF FOUND THEN
      IF v_credit_artist = v_uid THEN RETURN NULL; END IF;
      v_credit := v_track.source_track_id;
    END IF;
  END IF;

  PERFORM pg_advisory_xact_lock(hashtextextended('arena_stream:' || v_uid::text, 0));

  -- One record per listener per room play; extra tabs and reconnects reuse it.
  SELECT id INTO v_existing FROM public.stream_events
   WHERE user_id = v_uid
     AND created_at > now() - interval '6 hours'
     AND metadata->>'source' = 'arena_room'
     AND metadata->>'arena_track_id' = v_track.id::text
   ORDER BY created_at DESC LIMIT 1;
  IF v_existing IS NOT NULL THEN RETURN v_existing; END IF;

  -- Nobody listens to two rooms at once.
  IF EXISTS (
    SELECT 1 FROM public.stream_events
     WHERE user_id = v_uid
       AND created_at > now() - interval '30 seconds'
       AND metadata->>'source' = 'arena_room'
       AND metadata->>'stream_id' IS DISTINCT FROM v_track.stream_id::text
  ) THEN RETURN NULL; END IF;

  v_event := public.record_stream_event(
    v_credit, 0, false, false, false, false, p_client_session_id,
    COALESCE(p_metadata, '{}'::jsonb) || jsonb_build_object(
      'source', 'arena_room',
      'arena_track_id', v_track.id,
      'stream_id', v_track.stream_id
    )
  );
  RETURN (v_event->>'id')::uuid;
END;
$function$;

REVOKE EXECUTE ON FUNCTION public.start_arena_audience_stream(uuid, text, jsonb) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.start_arena_audience_stream(uuid, text, jsonb) TO authenticated, service_role;

CREATE OR REPLACE FUNCTION public.update_stream_playback_progress(p_event_id uuid, p_duration_played_seconds integer)
 RETURNS boolean
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE v_event public.stream_events%ROWTYPE; v_duration integer;
  v_arena_id text; v_arena_status text; v_arena_updated timestamptz; v_stream_status text;
BEGIN
 IF auth.uid() IS NULL THEN RAISE EXCEPTION 'Authentication required'; END IF;
 SELECT * INTO v_event FROM public.stream_events WHERE id=p_event_id AND user_id=auth.uid() FOR UPDATE;
 IF NOT FOUND THEN RAISE EXCEPTION 'Unknown playback'; END IF;
 v_duration := LEAST(GREATEST(COALESCE(p_duration_played_seconds,0),0),36000, GREATEST(0,FLOOR(EXTRACT(EPOCH FROM (clock_timestamp()-v_event.created_at)))::integer));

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

 UPDATE public.stream_events SET duration_played_seconds=GREATEST(duration_played_seconds,v_duration) WHERE id=v_event.id;
 RETURN v_duration >= 30;
END; $function$;