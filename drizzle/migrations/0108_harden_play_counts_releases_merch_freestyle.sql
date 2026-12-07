CREATE OR REPLACE FUNCTION public.increment_track_play_count(_track_id uuid)
 RETURNS integer LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public'
AS $function$
DECLARE new_count integer; recent integer;
BEGIN
  IF _track_id IS NULL THEN RAISE EXCEPTION 'track id required'; END IF;
  IF auth.uid() IS NULL THEN RAISE EXCEPTION 'sign in required'; END IF;
  -- Count only when the caller just recorded exactly one start for this song.
  SELECT count(*) INTO recent FROM public.stream_events
   WHERE user_id = auth.uid() AND track_id = _track_id AND created_at > now() - interval '30 seconds';
  IF recent <> 1 THEN
    SELECT COALESCE(play_count,0) INTO new_count FROM public.play_tracks WHERE id = _track_id;
    RETURN COALESCE(new_count, 0);
  END IF;
  UPDATE public.play_tracks SET play_count = COALESCE(play_count, 0) + 1
   WHERE id = _track_id RETURNING play_count INTO new_count;
  RETURN COALESCE(new_count, 0);
END;
$function$;
REVOKE EXECUTE ON FUNCTION public.increment_track_play_count(uuid) FROM public, anon;
GRANT EXECUTE ON FUNCTION public.increment_track_play_count(uuid) TO authenticated, service_role;

REVOKE EXECUTE ON FUNCTION public.finalize_freestyle_battle(uuid) FROM public, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.finalize_freestyle_battle(uuid) TO service_role;

CREATE OR REPLACE FUNCTION public.control_freestyle_challenge(_id uuid, _action text, _stream_id uuid DEFAULT NULL::uuid, _scheduled_at timestamp with time zone DEFAULT NULL::timestamp with time zone)
 RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public'
AS $function$
DECLARE c public.freestyle_challenges; owner uuid; is_admin boolean;
BEGIN
 PERFORM pg_advisory_xact_lock(731910);
 SELECT * INTO c FROM public.freestyle_challenges WHERE id=_id FOR UPDATE;
 IF c.id IS NULL OR auth.uid() IS NULL THEN RAISE EXCEPTION 'Challenge not found'; END IF;
 IF _action='cancel' AND c.status IN ('pending','accepted','scheduled') AND auth.uid() IN (c.artist_a_id,c.artist_b_id) THEN UPDATE public.freestyle_challenges SET status='cancelled' WHERE id=_id; RETURN; END IF;
 is_admin := public.has_role(auth.uid(),'admin');
 SELECT host_id INTO owner FROM public.streams WHERE id=coalesce(_stream_id,c.stream_id);
 IF NOT is_admin AND (owner IS DISTINCT FROM auth.uid() OR NOT public.has_role(auth.uid(),'host')) THEN RAISE EXCEPTION 'Only an authorized host or admin can control this queue'; END IF;
 IF NOT is_admin AND _action='cancel' AND (c.stream_id IS NULL OR c.stream_id IS DISTINCT FROM _stream_id) THEN RAISE EXCEPTION 'This matchup is not on your stage'; END IF;
 IF c.stream_id IS NOT NULL AND c.stream_id IS DISTINCT FROM _stream_id AND _action='schedule' THEN RAISE EXCEPTION 'Matchup is already assigned to another stage'; END IF;
 IF _action='schedule' AND c.status IN ('accepted','scheduled') AND _stream_id IS NOT NULL AND _scheduled_at>clock_timestamp() THEN
  UPDATE public.freestyle_challenges SET status='scheduled',stream_id=_stream_id,scheduled_at=_scheduled_at WHERE id=_id;
 ELSIF _action='cancel' AND c.status IN ('pending','accepted','scheduled') THEN UPDATE public.freestyle_challenges SET status='cancelled' WHERE id=_id;
 ELSE RAISE EXCEPTION 'Invalid queue transition'; END IF;
END $function$;

CREATE OR REPLACE FUNCTION public.merch_featured_admin_guard()
 RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public'
AS $function$
BEGIN
  IF auth.uid() IS NULL OR public.has_role(auth.uid(),'admin') THEN RETURN NEW; END IF;
  IF TG_OP = 'INSERT' THEN NEW.is_featured := false;
  ELSIF NEW.is_featured IS DISTINCT FROM OLD.is_featured THEN NEW.is_featured := OLD.is_featured;
  END IF;
  RETURN NEW;
END $function$;
REVOKE EXECUTE ON FUNCTION public.merch_featured_admin_guard() FROM public, anon, authenticated;
DROP TRIGGER IF EXISTS merch_featured_admin_guard ON public.merch_products;
CREATE TRIGGER merch_featured_admin_guard BEFORE INSERT OR UPDATE ON public.merch_products
 FOR EACH ROW EXECUTE FUNCTION public.merch_featured_admin_guard();

CREATE OR REPLACE FUNCTION public.release_track_publish_ref_guard()
 RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public'
AS $function$
DECLARE owner uuid;
BEGIN
  IF NEW.published_track_id IS NULL THEN RETURN NEW; END IF;
  IF TG_OP = 'UPDATE' AND NEW.published_track_id IS NOT DISTINCT FROM OLD.published_track_id THEN RETURN NEW; END IF;
  SELECT r.user_id INTO owner FROM public.distribution_releases r WHERE r.id = NEW.release_id;
  IF NOT EXISTS (SELECT 1 FROM public.play_tracks t WHERE t.id = NEW.published_track_id AND t.artist_user_id = owner) THEN
    RAISE EXCEPTION 'Linked song must belong to the release artist';
  END IF;
  RETURN NEW;
END $function$;
REVOKE EXECUTE ON FUNCTION public.release_track_publish_ref_guard() FROM public, anon, authenticated;
DROP TRIGGER IF EXISTS release_track_publish_ref_guard ON public.distribution_release_tracks;
CREATE TRIGGER release_track_publish_ref_guard BEFORE INSERT OR UPDATE OF published_track_id, release_id ON public.distribution_release_tracks
 FOR EACH ROW EXECUTE FUNCTION public.release_track_publish_ref_guard();

CREATE OR REPLACE FUNCTION public.deliver_release(_release_id uuid)
 RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public'
AS $function$
DECLARE
  _rel record; _sid uuid; _t record; _pt uuid; _published int := 0; _dest text; _dests text[];
BEGIN
  IF NOT public.has_role(auth.uid(), 'admin') THEN RAISE EXCEPTION 'Forbidden'; END IF;
  SELECT * INTO _rel FROM public.distribution_releases WHERE id = _release_id;
  IF NOT FOUND THEN RAISE EXCEPTION 'Release not found'; END IF;
  IF _rel.status NOT IN ('approved', 'live') THEN RAISE EXCEPTION 'Release must be approved before delivery'; END IF;
  _sid := public.ensure_profile_stream(_rel.user_id);
  FOR _t IN
    SELECT * FROM public.distribution_release_tracks
    WHERE release_id = _release_id AND audio_url IS NOT NULL AND audio_url <> ''
    ORDER BY track_number
  LOOP
    IF _t.published_track_id IS NOT NULL
       AND EXISTS (SELECT 1 FROM public.play_tracks WHERE id = _t.published_track_id AND artist_user_id = _rel.user_id) THEN
      UPDATE public.play_tracks
        SET title = _t.title, artist_name = _rel.artist_name, audio_url = _t.audio_url,
            cover_url = _rel.artwork_url, duration_seconds = _t.duration_secs,
            position = _t.track_number, updated_at = now()
        WHERE id = _t.published_track_id AND artist_user_id = _rel.user_id;
      _published := _published + 1;
      CONTINUE;
    END IF;
    INSERT INTO public.play_tracks
      (stream_id, artist_user_id, artist_name, title, audio_url, cover_url, duration_seconds, position, status)
    VALUES
      (_sid, _rel.user_id, _rel.artist_name, _t.title, _t.audio_url, _rel.artwork_url, _t.duration_secs, _t.track_number, 'completed')
    RETURNING id INTO _pt;
    UPDATE public.distribution_release_tracks SET published_track_id = _pt WHERE id = _t.id;
    _published := _published + 1;
  END LOOP;
  _dests := COALESCE(NULLIF(_rel.dsp_targets, '{}'), ARRAY['tunevio-streaming']);
  FOREACH _dest IN ARRAY _dests LOOP
    INSERT INTO public.distribution_deliveries
      (release_id, destination, status, attempts, tracks_published, delivered_at, last_error)
    VALUES
      (_release_id, _dest, CASE WHEN _published > 0 THEN 'delivered' ELSE 'failed' END, 1, _published,
       CASE WHEN _published > 0 THEN now() ELSE NULL END,
       CASE WHEN _published > 0 THEN NULL ELSE 'No track with master audio' END)
    ON CONFLICT (release_id, destination) DO UPDATE
      SET status = EXCLUDED.status, attempts = public.distribution_deliveries.attempts + 1,
          tracks_published = EXCLUDED.tracks_published, delivered_at = EXCLUDED.delivered_at,
          taken_down_at = NULL, last_error = EXCLUDED.last_error;
  END LOOP;
  IF _published > 0 THEN
    UPDATE public.distribution_releases
      SET status = 'live', delivered_at = now(), takedown_status = 'none', taken_down_at = NULL, takedown_requested_at = NULL
      WHERE id = _release_id;
  END IF;
  RETURN jsonb_build_object('tracks_published', _published, 'destinations', array_length(_dests, 1));
END;
$function$;