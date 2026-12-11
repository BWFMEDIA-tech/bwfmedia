ALTER TABLE public.events ADD COLUMN mic_drop_booking_enabled boolean NOT NULL DEFAULT false, ADD COLUMN mic_drop_timezone text NOT NULL DEFAULT 'America/Chicago';
ALTER TABLE public.block_bookings ADD COLUMN mic_drop_event_id uuid REFERENCES public.events(id), ADD COLUMN mic_drop_track_id uuid REFERENCES public.play_tracks(id) ON DELETE SET NULL, ADD COLUMN mic_drop_song_title text, ADD COLUMN mic_drop_artwork text, ADD COLUMN mic_drop_environment text;
CREATE INDEX block_bookings_mic_drop_event_idx ON public.block_bookings(mic_drop_event_id);
CREATE INDEX block_bookings_mic_drop_track_idx ON public.block_bookings(mic_drop_track_id);
CREATE INDEX block_bookings_mic_drop_owner_idx ON public.block_bookings(user_id,created_at DESC) WHERE mic_drop_event_id IS NOT NULL;
CREATE UNIQUE INDEX block_bookings_mic_drop_session_idx ON public.block_bookings(stripe_session_id) WHERE mic_drop_event_id IS NOT NULL;
CREATE OR REPLACE FUNCTION public.mic_drop_schedule_guard() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
BEGIN
 IF (TG_OP='INSERT' AND NEW.mic_drop_booking_enabled) OR (TG_OP='UPDATE' AND (OLD.mic_drop_booking_enabled OR NEW.mic_drop_booking_enabled OR NEW.mic_drop_timezone IS DISTINCT FROM OLD.mic_drop_timezone)) THEN
  IF auth.role() <> 'service_role' AND NOT public.has_role(auth.uid(),'admin') THEN RAISE EXCEPTION 'Only administrators set Mic Drop schedules'; END IF;
 END IF;
 RETURN NEW;
END $$;
CREATE TRIGGER mic_drop_schedule_guard BEFORE INSERT OR UPDATE ON public.events FOR EACH ROW EXECUTE FUNCTION public.mic_drop_schedule_guard();
CREATE OR REPLACE FUNCTION public.mic_drop_booking_guard() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE ev public.events; song public.play_tracks; expected integer;
BEGIN
 IF NEW.mic_drop_event_id IS NULL AND (TG_OP='INSERT' OR OLD.mic_drop_event_id IS NULL) THEN RETURN NEW; END IF;
 IF TG_OP='DELETE' THEN RETURN OLD; END IF;
 IF TG_OP='UPDATE' THEN
  IF NEW.user_id IS DISTINCT FROM OLD.user_id OR NEW.mic_drop_event_id IS DISTINCT FROM OLD.mic_drop_event_id OR NEW.package_id IS DISTINCT FROM OLD.package_id OR NEW.amount_cents IS DISTINCT FROM OLD.amount_cents OR NEW.preferred_date IS DISTINCT FROM OLD.preferred_date OR NEW.preferred_time IS DISTINCT FROM OLD.preferred_time OR NEW.mic_drop_environment IS DISTINCT FROM OLD.mic_drop_environment OR NEW.mic_drop_song_title IS DISTINCT FROM OLD.mic_drop_song_title OR NEW.mic_drop_artwork IS DISTINCT FROM OLD.mic_drop_artwork OR (NEW.mic_drop_track_id IS DISTINCT FROM OLD.mic_drop_track_id AND NEW.mic_drop_track_id IS NOT NULL) THEN RAISE EXCEPTION 'Mic Drop booking details are immutable'; END IF;
  IF auth.role() <> 'service_role' AND (NEW.status IS DISTINCT FROM OLD.status OR NEW.paid_at IS DISTINCT FROM OLD.paid_at OR NEW.amount_paid_cents IS DISTINCT FROM OLD.amount_paid_cents OR NEW.stripe_session_id IS DISTINCT FROM OLD.stripe_session_id OR NEW.stripe_payment_intent_id IS DISTINCT FROM OLD.stripe_payment_intent_id) THEN RAISE EXCEPTION 'Payment updates require verification'; END IF;
  RETURN NEW;
 END IF;
 IF NEW.user_id IS NULL OR NOT (public.has_role(NEW.user_id,'artist') OR public.has_role(NEW.user_id,'admin')) THEN RAISE EXCEPTION 'Artist access required'; END IF;
 IF auth.role() <> 'service_role' AND NEW.user_id IS DISTINCT FROM auth.uid() THEN RAISE EXCEPTION 'Booking owner mismatch'; END IF;
 SELECT * INTO ev FROM public.events WHERE id=NEW.mic_drop_event_id;
 IF NOT FOUND OR NOT ev.mic_drop_booking_enabled OR ev.status <> 'scheduled' OR ev.starts_at <= now() THEN RAISE EXCEPTION 'No scheduled Mic Drop event available'; END IF;
 SELECT * INTO song FROM public.play_tracks WHERE id=NEW.mic_drop_track_id AND artist_user_id=NEW.user_id;
 IF NOT FOUND THEN RAISE EXCEPTION 'Select a song from your own profile'; END IF;
 expected := CASE NEW.package_id WHEN 'mic_drop_150' THEN 15000 WHEN 'mic_drop_300' THEN 30000 ELSE NULL END;
 IF expected IS NULL OR NEW.amount_cents <> expected OR NEW.mic_drop_environment NOT IN ('sandbox','live') OR NEW.mic_drop_environment IS NULL THEN RAISE EXCEPTION 'Invalid Mic Drop package or payment mode'; END IF;
 IF NEW.status <> 'pending' OR NEW.paid_at IS NOT NULL OR NEW.stripe_session_id IS NOT NULL OR NEW.stripe_payment_intent_id IS NOT NULL OR NEW.amount_paid_cents IS NOT NULL THEN RAISE EXCEPTION 'New booking must be unpaid'; END IF;
 NEW.preferred_date := (ev.starts_at AT TIME ZONE ev.mic_drop_timezone)::date;
 NEW.preferred_time := to_char(ev.starts_at AT TIME ZONE ev.mic_drop_timezone,'HH24:MI') || ' ' || ev.mic_drop_timezone;
 NEW.mic_drop_song_title := song.title;
 NEW.mic_drop_artwork := song.cover_url;
 NEW.shoot_type := 'Mic Drop'; NEW.location := coalesce(ev.location,'Tunevio');
 RETURN NEW;
END $$;
CREATE TRIGGER mic_drop_booking_guard BEFORE INSERT OR UPDATE ON public.block_bookings FOR EACH ROW EXECUTE FUNCTION public.mic_drop_booking_guard();