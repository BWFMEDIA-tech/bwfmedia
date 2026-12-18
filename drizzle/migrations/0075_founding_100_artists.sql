CREATE TABLE public.founding_artists (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  artist_id uuid UNIQUE REFERENCES public.profiles(id) ON DELETE SET NULL,
  status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','approved','rejected','revoked')),
  membership_number integer UNIQUE CHECK (membership_number BETWEEN 1 AND 100),
  artist_name text NOT NULL,
  genre text,
  bio text,
  link text,
  applied_at timestamptz NOT NULL DEFAULT now(),
  decided_at timestamptz,
  decided_by uuid,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT founding_number_matches_status CHECK ((status IN ('approved','revoked')) = (membership_number IS NOT NULL))
);
GRANT SELECT ON public.founding_artists TO authenticated;
GRANT ALL ON public.founding_artists TO service_role;
ALTER TABLE public.founding_artists ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Artists read own founding application, admins read all"
  ON public.founding_artists FOR SELECT TO authenticated
  USING (artist_id = (select auth.uid()) OR (select public.has_role((select auth.uid()), 'admin')));
CREATE INDEX founding_artists_status_idx ON public.founding_artists (status, applied_at);

CREATE TABLE public.founding_artist_events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  founding_id uuid NOT NULL REFERENCES public.founding_artists(id) ON DELETE CASCADE,
  action text NOT NULL,
  membership_number integer,
  artist_name text,
  actor_id uuid,
  note text,
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT ON public.founding_artist_events TO authenticated;
GRANT ALL ON public.founding_artist_events TO service_role;
ALTER TABLE public.founding_artist_events ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Admins read founding history"
  ON public.founding_artist_events FOR SELECT TO authenticated
  USING ((select public.has_role((select auth.uid()), 'admin')));
CREATE INDEX founding_artist_events_founding_idx ON public.founding_artist_events (founding_id, created_at DESC);

-- Numbers are permanent: never changed, never moved to another artist, never deleted.
CREATE OR REPLACE FUNCTION public.founding_artists_guard()
RETURNS trigger LANGUAGE plpgsql SET search_path = public AS $$
BEGIN
  IF TG_OP = 'DELETE' THEN
    IF OLD.membership_number IS NOT NULL THEN
      RAISE EXCEPTION 'A Founding 100 number is permanent and cannot be deleted';
    END IF;
    RETURN OLD;
  END IF;
  IF OLD.membership_number IS NOT NULL AND NEW.membership_number IS DISTINCT FROM OLD.membership_number THEN
    RAISE EXCEPTION 'A Founding 100 number cannot be changed once assigned';
  END IF;
  IF NEW.artist_id IS DISTINCT FROM OLD.artist_id AND NEW.artist_id IS NOT NULL THEN
    RAISE EXCEPTION 'A Founding 100 record cannot be moved to another artist';
  END IF;
  NEW.updated_at := now();
  RETURN NEW;
END $$;
CREATE TRIGGER founding_artists_guard BEFORE UPDATE OR DELETE ON public.founding_artists
  FOR EACH ROW EXECUTE FUNCTION public.founding_artists_guard();

-- Picks the requested number, or the lowest one never issued. Caller must hold the lock.
CREATE OR REPLACE FUNCTION public.founding_pick_number(_number integer)
RETURNS integer LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE n integer;
BEGIN
  IF _number IS NOT NULL THEN
    IF _number < 1 OR _number > 100 THEN RAISE EXCEPTION 'Membership numbers run from 1 to 100'; END IF;
    IF EXISTS (SELECT 1 FROM founding_artists WHERE membership_number = _number) THEN
      RAISE EXCEPTION 'Number % has already been issued', _number;
    END IF;
    RETURN _number;
  END IF;
  SELECT min(g) INTO n FROM generate_series(1, 100) g
   WHERE NOT EXISTS (SELECT 1 FROM founding_artists f WHERE f.membership_number = g);
  IF n IS NULL THEN RAISE EXCEPTION 'All 100 Founding numbers have been issued'; END IF;
  RETURN n;
END $$;
REVOKE EXECUTE ON FUNCTION public.founding_pick_number(integer) FROM public, anon, authenticated;

CREATE OR REPLACE FUNCTION public.founding_log(_founding_id uuid, _action text, _number integer, _name text, _note text)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  INSERT INTO founding_artist_events (founding_id, action, membership_number, artist_name, actor_id, note)
  VALUES (_founding_id, _action, _number, _name, auth.uid(), nullif(btrim(coalesce(_note, '')), ''));
  IF _action <> 'applied' THEN
    INSERT INTO admin_audit_log (actor_id, actor_email, action, category, target_type, target_id, summary, metadata)
    VALUES (auth.uid(), auth.jwt() ->> 'email', 'founding_100_' || _action, 'artists', 'founding_artist', _founding_id::text,
            'Founding 100 ' || _action || ': ' || coalesce(_name, 'artist') || coalesce(' (#' || lpad(_number::text, 3, '0') || ')', ''),
            jsonb_build_object('membership_number', _number, 'note', _note));
  END IF;
END $$;
REVOKE EXECUTE ON FUNCTION public.founding_log(uuid, text, integer, text, text) FROM public, anon, authenticated;

-- Public list: approved members and which numbers are taken. Never exposes applications or notes.
CREATE OR REPLACE FUNCTION public.get_founding_100()
RETURNS TABLE(membership_number integer, state text, artist_id uuid, public_id uuid, name text, avatar_url text, genre text, approved_at timestamptz)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT f.membership_number,
         CASE WHEN f.status = 'approved' AND p.id IS NOT NULL THEN 'member' ELSE 'retired' END,
         CASE WHEN f.status = 'approved' THEN p.id END,
         CASE WHEN f.status = 'approved' THEN p.public_id END,
         CASE WHEN f.status = 'approved' AND p.id IS NOT NULL
              THEN coalesce(nullif(p.stage_name, ''), nullif(p.display_name, ''), nullif(p.username, ''), f.artist_name) END,
         CASE WHEN f.status = 'approved' THEN p.avatar_url END,
         CASE WHEN f.status = 'approved' AND p.id IS NOT NULL THEN coalesce(nullif(p.genre, ''), f.genre) END,
         CASE WHEN f.status = 'approved' AND p.id IS NOT NULL THEN f.decided_at END
  FROM founding_artists f
  LEFT JOIN profiles p ON p.id = f.artist_id
  WHERE f.membership_number IS NOT NULL
  ORDER BY f.membership_number;
$$;
GRANT EXECUTE ON FUNCTION public.get_founding_100() TO anon, authenticated, service_role;

CREATE OR REPLACE FUNCTION public.apply_founding_artist(_artist_name text, _genre text, _bio text, _link text)
RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE uid uuid := auth.uid(); new_id uuid; nm text := btrim(coalesce(_artist_name, '')); lk text := nullif(btrim(coalesce(_link, '')), '');
BEGIN
  IF uid IS NULL THEN RAISE EXCEPTION 'Sign in to apply'; END IF;
  IF NOT has_role(uid, 'artist') THEN RAISE EXCEPTION 'Only artists can apply for Founding 100'; END IF;
  IF length(nm) < 1 OR length(nm) > 80 THEN RAISE EXCEPTION 'Enter your artist name'; END IF;
  IF length(coalesce(_genre, '')) > 60 OR length(coalesce(_bio, '')) > 1000 OR length(coalesce(lk, '')) > 300 THEN
    RAISE EXCEPTION 'One of the answers is too long';
  END IF;
  IF lk IS NOT NULL AND lk !~* '^https?://' THEN RAISE EXCEPTION 'The link must start with http:// or https://'; END IF;
  PERFORM pg_advisory_xact_lock(hashtext('founding_100'));
  IF EXISTS (SELECT 1 FROM founding_artists WHERE artist_id = uid) THEN RAISE EXCEPTION 'You have already applied'; END IF;
  IF (SELECT count(*) FROM founding_artists WHERE membership_number IS NOT NULL) >= 100 THEN
    RAISE EXCEPTION 'All 100 Founding numbers have been issued';
  END IF;
  INSERT INTO founding_artists (artist_id, artist_name, genre, bio, link)
  VALUES (uid, nm, nullif(btrim(coalesce(_genre, '')), ''), nullif(btrim(coalesce(_bio, '')), ''), lk)
  RETURNING id INTO new_id;
  PERFORM founding_log(new_id, 'applied', NULL, nm, NULL);
  RETURN new_id;
END $$;
REVOKE EXECUTE ON FUNCTION public.apply_founding_artist(text, text, text, text) FROM public, anon;
GRANT EXECUTE ON FUNCTION public.apply_founding_artist(text, text, text, text) TO authenticated;

CREATE OR REPLACE FUNCTION public.decide_founding_artist(_id uuid, _action text, _number integer DEFAULT NULL, _note text DEFAULT NULL)
RETURNS integer LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE uid uuid := auth.uid(); r founding_artists; n integer;
BEGIN
  IF uid IS NULL OR NOT has_role(uid, 'admin') THEN RAISE EXCEPTION 'Administrators only'; END IF;
  PERFORM pg_advisory_xact_lock(hashtext('founding_100'));
  SELECT * INTO r FROM founding_artists WHERE id = _id FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Application not found'; END IF;
  IF _action = 'approve' THEN
    IF r.status NOT IN ('pending', 'rejected') THEN RAISE EXCEPTION 'This application has already been decided'; END IF;
    IF r.artist_id IS NULL OR NOT has_role(r.artist_id, 'artist') THEN RAISE EXCEPTION 'This account is no longer an artist'; END IF;
    n := founding_pick_number(_number);
    UPDATE founding_artists SET status = 'approved', membership_number = n, decided_at = now(), decided_by = uid WHERE id = _id;
  ELSIF _action = 'reject' THEN
    IF r.status <> 'pending' THEN RAISE EXCEPTION 'Only pending applications can be rejected'; END IF;
    UPDATE founding_artists SET status = 'rejected', decided_at = now(), decided_by = uid WHERE id = _id;
  ELSIF _action = 'revoke' THEN
    IF r.status <> 'approved' THEN RAISE EXCEPTION 'Only active memberships can be revoked'; END IF;
    n := r.membership_number;
    UPDATE founding_artists SET status = 'revoked', decided_at = now(), decided_by = uid WHERE id = _id;
  ELSIF _action = 'restore' THEN
    IF r.status <> 'revoked' THEN RAISE EXCEPTION 'Only revoked memberships can be restored'; END IF;
    IF r.artist_id IS NULL THEN RAISE EXCEPTION 'This account no longer exists'; END IF;
    n := r.membership_number;
    UPDATE founding_artists SET status = 'approved', decided_at = now(), decided_by = uid WHERE id = _id;
  ELSE
    RAISE EXCEPTION 'Unknown action';
  END IF;
  PERFORM founding_log(_id, _action, n, r.artist_name, _note);
  RETURN n;
END $$;
REVOKE EXECUTE ON FUNCTION public.decide_founding_artist(uuid, text, integer, text) FROM public, anon;
GRANT EXECUTE ON FUNCTION public.decide_founding_artist(uuid, text, integer, text) TO authenticated;

CREATE OR REPLACE FUNCTION public.admin_add_founding_artist(_artist_id uuid, _number integer DEFAULT NULL, _note text DEFAULT NULL)
RETURNS integer LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE uid uuid := auth.uid(); n integer; nm text; g text; new_id uuid;
BEGIN
  IF uid IS NULL OR NOT has_role(uid, 'admin') THEN RAISE EXCEPTION 'Administrators only'; END IF;
  IF NOT has_role(_artist_id, 'artist') THEN RAISE EXCEPTION 'That account is not an artist'; END IF;
  PERFORM pg_advisory_xact_lock(hashtext('founding_100'));
  IF EXISTS (SELECT 1 FROM founding_artists WHERE artist_id = _artist_id) THEN
    RAISE EXCEPTION 'This artist already has a Founding 100 record. Use it instead.';
  END IF;
  SELECT coalesce(nullif(stage_name, ''), nullif(display_name, ''), nullif(username, ''), 'Artist'), nullif(genre, '')
    INTO nm, g FROM profiles WHERE id = _artist_id;
  IF NOT FOUND THEN RAISE EXCEPTION 'Artist profile not found'; END IF;
  n := founding_pick_number(_number);
  INSERT INTO founding_artists (artist_id, status, membership_number, artist_name, genre, decided_at, decided_by)
  VALUES (_artist_id, 'approved', n, nm, g, now(), uid) RETURNING id INTO new_id;
  PERFORM founding_log(new_id, 'added', n, nm, _note);
  RETURN n;
END $$;
REVOKE EXECUTE ON FUNCTION public.admin_add_founding_artist(uuid, integer, text) FROM public, anon;
GRANT EXECUTE ON FUNCTION public.admin_add_founding_artist(uuid, integer, text) TO authenticated;