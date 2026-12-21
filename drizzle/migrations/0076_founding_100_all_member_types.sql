ALTER TABLE public.founding_artists
  ADD COLUMN member_type text NOT NULL DEFAULT 'artist'
  CONSTRAINT founding_member_type_check CHECK (member_type IN ('artist','listener','dj','host','label'));

-- A member type that names a platform role must be backed by that role.
CREATE OR REPLACE FUNCTION public.founding_type_allowed(_uid uuid, _type text)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT CASE _type
    WHEN 'artist' THEN has_role(_uid, 'artist')
    WHEN 'host' THEN has_role(_uid, 'host')
    WHEN 'listener' THEN true
    WHEN 'dj' THEN true
    WHEN 'label' THEN true
    ELSE false END;
$$;
REVOKE EXECUTE ON FUNCTION public.founding_type_allowed(uuid, text) FROM public, anon, authenticated;

CREATE OR REPLACE FUNCTION public.apply_founding_artist(_artist_name text, _genre text, _bio text, _link text, _member_type text)
RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE uid uuid := auth.uid(); new_id uuid; nm text := btrim(coalesce(_artist_name, '')); lk text := nullif(btrim(coalesce(_link, '')), '');
  mt text := coalesce(_member_type, 'artist');
BEGIN
  IF uid IS NULL THEN RAISE EXCEPTION 'Sign in to apply'; END IF;
  IF mt NOT IN ('artist','listener','dj','host','label') THEN RAISE EXCEPTION 'Choose how you take part in Tunevio'; END IF;
  IF NOT founding_type_allowed(uid, mt) THEN
    RAISE EXCEPTION 'Your account is not set up as %. Choose the option that matches your account.', CASE mt WHEN 'artist' THEN 'an artist' ELSE 'a host' END;
  END IF;
  IF length(nm) < 1 OR length(nm) > 80 THEN RAISE EXCEPTION 'Enter your name'; END IF;
  IF length(coalesce(_genre, '')) > 60 OR length(coalesce(_bio, '')) > 1000 OR length(coalesce(lk, '')) > 300 THEN
    RAISE EXCEPTION 'One of the answers is too long';
  END IF;
  IF lk IS NOT NULL AND lk !~* '^https?://' THEN RAISE EXCEPTION 'The link must start with http:// or https://'; END IF;
  PERFORM pg_advisory_xact_lock(hashtext('founding_100'));
  IF EXISTS (SELECT 1 FROM founding_artists WHERE artist_id = uid) THEN RAISE EXCEPTION 'You have already applied'; END IF;
  IF (SELECT count(*) FROM founding_artists WHERE membership_number IS NOT NULL) >= 100 THEN
    RAISE EXCEPTION 'All 100 Founding numbers have been issued';
  END IF;
  INSERT INTO founding_artists (artist_id, member_type, artist_name, genre, bio, link)
  VALUES (uid, mt, nm, nullif(btrim(coalesce(_genre, '')), ''), nullif(btrim(coalesce(_bio, '')), ''), lk)
  RETURNING id INTO new_id;
  PERFORM founding_log(new_id, 'applied', NULL, nm, NULL);
  RETURN new_id;
END $$;
REVOKE EXECUTE ON FUNCTION public.apply_founding_artist(text, text, text, text, text) FROM public, anon;
GRANT EXECUTE ON FUNCTION public.apply_founding_artist(text, text, text, text, text) TO authenticated;

-- Older app versions still call the four-answer form; it keeps applying as an artist.
CREATE OR REPLACE FUNCTION public.apply_founding_artist(_artist_name text, _genre text, _bio text, _link text)
RETURNS uuid LANGUAGE sql SECURITY DEFINER SET search_path = public AS $$
  SELECT public.apply_founding_artist(_artist_name, _genre, _bio, _link, 'artist');
$$;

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
    IF r.artist_id IS NULL THEN RAISE EXCEPTION 'This account no longer exists'; END IF;
    IF NOT founding_type_allowed(r.artist_id, r.member_type) THEN
      RAISE EXCEPTION 'This account is no longer %', CASE r.member_type WHEN 'artist' THEN 'an artist' ELSE 'a host' END;
    END IF;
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

CREATE OR REPLACE FUNCTION public.admin_add_founding_artist(_artist_id uuid, _number integer, _note text, _member_type text)
RETURNS integer LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE uid uuid := auth.uid(); n integer; nm text; g text; new_id uuid; mt text := coalesce(_member_type, 'artist');
BEGIN
  IF uid IS NULL OR NOT has_role(uid, 'admin') THEN RAISE EXCEPTION 'Administrators only'; END IF;
  IF mt NOT IN ('artist','listener','dj','host','label') THEN RAISE EXCEPTION 'Choose a member type'; END IF;
  IF NOT founding_type_allowed(_artist_id, mt) THEN
    RAISE EXCEPTION 'That account is not %', CASE mt WHEN 'artist' THEN 'an artist' ELSE 'a host' END;
  END IF;
  PERFORM pg_advisory_xact_lock(hashtext('founding_100'));
  IF EXISTS (SELECT 1 FROM founding_artists WHERE artist_id = _artist_id) THEN
    RAISE EXCEPTION 'This member already has a Founding 100 record. Use it instead.';
  END IF;
  SELECT coalesce(nullif(stage_name, ''), nullif(display_name, ''), nullif(username, ''), 'Member'), nullif(genre, '')
    INTO nm, g FROM profiles WHERE id = _artist_id;
  IF NOT FOUND THEN RAISE EXCEPTION 'Profile not found'; END IF;
  n := founding_pick_number(_number);
  INSERT INTO founding_artists (artist_id, member_type, status, membership_number, artist_name, genre, decided_at, decided_by)
  VALUES (_artist_id, mt, 'approved', n, nm, g, now(), uid) RETURNING id INTO new_id;
  PERFORM founding_log(new_id, 'added', n, nm, _note);
  RETURN n;
END $$;
REVOKE EXECUTE ON FUNCTION public.admin_add_founding_artist(uuid, integer, text, text) FROM public, anon;
GRANT EXECUTE ON FUNCTION public.admin_add_founding_artist(uuid, integer, text, text) TO authenticated;

CREATE OR REPLACE FUNCTION public.admin_add_founding_artist(_artist_id uuid, _number integer DEFAULT NULL, _note text DEFAULT NULL)
RETURNS integer LANGUAGE sql SECURITY DEFINER SET search_path = public AS $$
  SELECT public.admin_add_founding_artist(_artist_id, _number, _note, 'artist');
$$;

-- Public list with each member's type. Still never exposes applications or notes.
CREATE OR REPLACE FUNCTION public.get_founding_members()
RETURNS TABLE(membership_number integer, state text, artist_id uuid, public_id uuid, name text, avatar_url text, genre text, member_type text)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT f.membership_number,
         CASE WHEN f.status = 'approved' AND p.id IS NOT NULL THEN 'member' ELSE 'retired' END,
         CASE WHEN f.status = 'approved' THEN p.id END,
         CASE WHEN f.status = 'approved' THEN p.public_id END,
         CASE WHEN f.status = 'approved' AND p.id IS NOT NULL
              THEN coalesce(nullif(p.stage_name, ''), nullif(p.display_name, ''), nullif(p.username, ''), f.artist_name) END,
         CASE WHEN f.status = 'approved' THEN p.avatar_url END,
         CASE WHEN f.status = 'approved' AND p.id IS NOT NULL THEN coalesce(nullif(p.genre, ''), f.genre) END,
         CASE WHEN f.status = 'approved' AND p.id IS NOT NULL THEN f.member_type END
  FROM founding_artists f
  LEFT JOIN profiles p ON p.id = f.artist_id
  WHERE f.membership_number IS NOT NULL
  ORDER BY f.membership_number;
$$;
REVOKE EXECUTE ON FUNCTION public.get_founding_members() FROM public;
GRANT EXECUTE ON FUNCTION public.get_founding_members() TO anon, authenticated, service_role;