ALTER TABLE public.account_applications DROP CONSTRAINT IF EXISTS account_applications_status_check;
ALTER TABLE public.account_applications ADD CONSTRAINT account_applications_status_check
  CHECK (status IN ('pending_review','in_review','approved','rejected','info_requested','suspended'));
ALTER TABLE public.account_applications DROP CONSTRAINT IF EXISTS account_applications_account_type_check;
ALTER TABLE public.account_applications ADD CONSTRAINT account_applications_account_type_check
  CHECK (account_type IN ('listener','artist','dj','host','label'));

CREATE TABLE public.account_application_events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  application_id uuid NOT NULL REFERENCES public.account_applications(id) ON DELETE CASCADE,
  user_id uuid NOT NULL,
  actor_id uuid,
  action text NOT NULL,
  message text,
  internal_note text,
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT ON public.account_application_events TO authenticated;
GRANT ALL ON public.account_application_events TO service_role;
ALTER TABLE public.account_application_events ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Admins read application history" ON public.account_application_events
  FOR SELECT TO authenticated USING ((SELECT public.has_role((SELECT auth.uid()), 'admin')));
CREATE INDEX account_application_events_app_idx ON public.account_application_events (application_id, created_at DESC);

CREATE OR REPLACE FUNCTION public.account_application_details(_a jsonb)
RETURNS jsonb LANGUAGE plpgsql IMMUTABLE SET search_path = public AS $$
DECLARE d jsonb := '{}'::jsonb; k text;
BEGIN
  IF _a IS NULL OR jsonb_typeof(_a) <> 'object' THEN RETURN d; END IF;
  FOREACH k IN ARRAY ARRAY['signed_status','rights_ack','years_experience','city','equipment','availability','hosting_bio','demo_link',
    'label_name','website','business_type','roster_size','secondary_genre','bio','phone','genres','legal_business_name',
    'business_phone','business_address','tax_id','artist_agreement','royalty_agreement','host_agreement','community_guidelines',
    'dj_agreement','licensing_ack','label_agreement','representation_ack'] LOOP
    IF jsonb_typeof(_a -> k) = 'string' AND length(btrim(_a ->> k)) > 0 THEN
      d := d || jsonb_build_object(k, left(btrim(_a ->> k), CASE WHEN k IN ('bio','business_address') THEN 1000 ELSE 500 END));
    END IF;
  END LOOP;
  RETURN d;
END $$;

CREATE OR REPLACE FUNCTION public.account_application_missing(_app public.account_applications)
RETURNS text[] LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public AS $$
DECLARE req text[]; k text; miss text[] := ARRAY[]::text[];
BEGIN
  IF _app.account_type NOT IN ('host','dj','label') THEN RETURN miss; END IF;
  req := CASE _app.account_type
    WHEN 'host' THEN ARRAY['bio','hosting_bio','years_experience','host_agreement','community_guidelines']
    WHEN 'dj' THEN ARRAY['bio','years_experience','city','dj_agreement','licensing_ack']
    ELSE ARRAY['legal_business_name','label_name','business_phone','business_address','bio','website','label_agreement','representation_ack'] END;
  IF coalesce(_app.legal_first_name, '') = '' OR coalesce(_app.legal_last_name, '') = '' THEN miss := array_append(miss, 'legal_name'); END IF;
  IF coalesce(_app.country, '') = '' THEN miss := array_append(miss, 'country'); END IF;
  IF NOT EXISTS (SELECT 1 FROM public.profiles p WHERE p.id = _app.user_id AND coalesce(btrim(p.avatar_url), '') <> '') THEN
    miss := array_append(miss, 'profile_photo');
  END IF;
  FOREACH k IN ARRAY req LOOP
    IF coalesce(_app.details ->> k, '') = '' THEN miss := array_append(miss, k); END IF;
  END LOOP;
  RETURN miss;
END $$;
REVOKE ALL ON FUNCTION public.account_application_missing(public.account_applications) FROM PUBLIC, anon, authenticated;

-- Signup never grants host access; DJ and label signups wait for approval too.
CREATE OR REPLACE FUNCTION public.grant_requested_signup_role(_user_id uuid, _meta jsonb)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE r text := _meta->>'role'; t text := _meta->'application'->>'account_type';
BEGIN
  IF r = 'artist' AND coalesce(t, 'artist') NOT IN ('dj','label','host','listener')
     AND NOT EXISTS (SELECT 1 FROM public.account_applications a WHERE a.user_id = _user_id AND a.status = 'suspended') THEN
    INSERT INTO public.user_roles (user_id, role) VALUES (_user_id, 'artist'::public.app_role) ON CONFLICT DO NOTHING;
  END IF;
END $$;
REVOKE ALL ON FUNCTION public.grant_requested_signup_role(uuid, jsonb) FROM PUBLIC, anon, authenticated;

CREATE OR REPLACE FUNCTION public.capture_signup_application()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE a jsonb; t text; dob date; new_id uuid;
BEGIN
  a := NEW.raw_user_meta_data -> 'application';
  IF a IS NULL OR jsonb_typeof(a) <> 'object' THEN RETURN NEW; END IF;
  t := a ->> 'account_type';
  IF t NOT IN ('listener','artist','dj','host','label') THEN RETURN NEW; END IF;
  BEGIN dob := (a ->> 'date_of_birth')::date; EXCEPTION WHEN others THEN dob := NULL; END;
  INSERT INTO public.account_applications(user_id, account_type, status, legal_first_name, legal_last_name, date_of_birth, country, state_province, details)
  VALUES (NEW.id, t, CASE WHEN t = 'listener' THEN 'approved' ELSE 'pending_review' END,
    left(a ->> 'legal_first_name', 100), left(a ->> 'legal_last_name', 100), dob, left(a ->> 'country', 100), left(a ->> 'state_province', 100),
    public.account_application_details(a))
  ON CONFLICT (user_id, account_type) DO NOTHING
  RETURNING id INTO new_id;
  IF new_id IS NOT NULL AND t <> 'listener' THEN
    INSERT INTO public.account_application_events(application_id, user_id, actor_id, action) VALUES (new_id, NEW.id, NEW.id, 'submitted');
  END IF;
  RETURN NEW;
EXCEPTION WHEN others THEN
  RETURN NEW; -- never block signup
END $$;

CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  v_interests text[];
  v_location text;
BEGIN
  v_interests := CASE WHEN NEW.raw_user_meta_data ? 'interests'
    THEN ARRAY(SELECT jsonb_array_elements_text(NEW.raw_user_meta_data->'interests'))
    ELSE NULL END;
  v_location := NEW.raw_user_meta_data->>'location';

  BEGIN
    INSERT INTO public.profiles (id, display_name, avatar_url, stage_name, genre, bio)
    VALUES (NEW.id,
      COALESCE(NEW.raw_user_meta_data->>'display_name', NEW.raw_user_meta_data->>'full_name', split_part(NEW.email, '@', 1)),
      NEW.raw_user_meta_data->>'avatar_url', NEW.raw_user_meta_data->>'stage_name', NEW.raw_user_meta_data->>'genre',
      left(nullif(btrim(NEW.raw_user_meta_data->>'bio'), ''), 1000))
    ON CONFLICT (id) DO NOTHING;
  EXCEPTION WHEN OTHERS THEN
    RAISE WARNING '[handle_new_user] profile insert failed for %: %', NEW.id, SQLERRM;
  END;

  IF v_interests IS NOT NULL OR v_location IS NOT NULL OR NEW.email IS NOT NULL THEN
    BEGIN
      INSERT INTO public.user_accounts (user_id, email, interests, location)
      VALUES (NEW.id, NEW.email, v_interests, v_location)
      ON CONFLICT (user_id) DO UPDATE
        SET interests = COALESCE(EXCLUDED.interests, public.user_accounts.interests),
            location  = COALESCE(EXCLUDED.location,  public.user_accounts.location),
            email     = COALESCE(public.user_accounts.email, EXCLUDED.email),
            updated_at = now();
    EXCEPTION WHEN OTHERS THEN
      RAISE WARNING '[handle_new_user] user_accounts upsert failed for %: %', NEW.id, SQLERRM;
    END;
  END IF;

  -- Everyone starts as a member. Privileged roles are never taken from signup data.
  BEGIN
    INSERT INTO public.user_roles (user_id, role) VALUES (NEW.id, 'member'::public.app_role) ON CONFLICT DO NOTHING;
    -- Open artist registration is granted only once the email is verified.
    IF NEW.email_confirmed_at IS NOT NULL THEN
      PERFORM public.grant_requested_signup_role(NEW.id, NEW.raw_user_meta_data);
    END IF;
  EXCEPTION WHEN OTHERS THEN
    RAISE WARNING '[handle_new_user] role insert failed for %: %', NEW.id, SQLERRM;
  END;
  RETURN NEW;
END $$;

CREATE OR REPLACE FUNCTION public.decide_account_application(_id uuid, _decision text, _message text, _internal_note text)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE app public.account_applications; prev text; granted public.app_role; miss text[]; actor uuid := auth.uid();
  msg text := nullif(left(btrim(coalesce(_message, '')), 1000), ''); note text := nullif(left(btrim(coalesce(_internal_note, '')), 2000), '');
BEGIN
  IF actor IS NULL OR NOT public.has_role(actor, 'admin') THEN RAISE EXCEPTION 'Forbidden'; END IF;
  IF _decision NOT IN ('approved','rejected','info_requested','pending_review','in_review','suspended') THEN RAISE EXCEPTION 'Invalid decision'; END IF;
  SELECT * INTO app FROM public.account_applications WHERE id = _id FOR UPDATE;
  IF app.id IS NULL THEN RAISE EXCEPTION 'Application not found'; END IF;
  IF app.user_id = actor THEN RAISE EXCEPTION 'You cannot review your own application'; END IF;
  IF _decision IN ('rejected','info_requested','suspended') AND msg IS NULL THEN
    RAISE EXCEPTION 'Add a message that explains this decision to the applicant';
  END IF;
  prev := app.status;
  granted := CASE app.account_type WHEN 'host' THEN 'host'::public.app_role WHEN 'listener' THEN NULL ELSE 'artist'::public.app_role END;
  IF _decision = 'approved' THEN
    miss := public.account_application_missing(app);
    IF coalesce(array_length(miss, 1), 0) > 0 THEN
      RAISE EXCEPTION 'This application is incomplete: %', array_to_string(miss, ', ');
    END IF;
    IF NOT EXISTS (SELECT 1 FROM auth.users u WHERE u.id = app.user_id AND u.email_confirmed_at IS NOT NULL) THEN
      RAISE EXCEPTION 'The applicant has not verified their email yet';
    END IF;
    IF granted IS NOT NULL THEN
      INSERT INTO public.user_roles(user_id, role) VALUES (app.user_id, granted) ON CONFLICT DO NOTHING;
    END IF;
  ELSIF granted IS NOT NULL AND (_decision = 'suspended'
      OR (_decision = 'rejected' AND prev = 'approved' AND app.account_type IN ('host','dj','label'))) THEN
    DELETE FROM public.user_roles WHERE user_id = app.user_id AND role = granted;
  END IF;
  UPDATE public.account_applications
    SET status = _decision, review_note = msg, reviewed_by = actor, reviewed_at = now(), updated_at = now()
    WHERE id = _id;
  INSERT INTO public.account_application_events(application_id, user_id, actor_id, action, message, internal_note)
  VALUES (app.id, app.user_id, actor, _decision, msg, note);
  INSERT INTO public.admin_audit_log(actor_id, action, category, target_type, target_id, summary, metadata)
  VALUES (actor, 'application.' || _decision, 'admin', 'account_application', app.id::text,
    app.account_type || ' application ' || _decision,
    jsonb_build_object('user_id', app.user_id, 'account_type', app.account_type, 'previous_status', prev, 'note', msg, 'internal_note', note));
END $$;
REVOKE ALL ON FUNCTION public.decide_account_application(uuid, text, text, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.decide_account_application(uuid, text, text, text) TO authenticated, service_role;

CREATE OR REPLACE FUNCTION public.review_account_application(_id uuid, _decision text, _note text)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  PERFORM public.decide_account_application(_id, _decision, _note, NULL);
END $$;
REVOKE ALL ON FUNCTION public.review_account_application(uuid, text, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.review_account_application(uuid, text, text) TO authenticated, service_role;

CREATE OR REPLACE FUNCTION public.submit_account_application(_type text, _data jsonb)
RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE uid uuid := auth.uid(); app public.account_applications; dob date; app_id uuid; act text := 'submitted';
BEGIN
  IF uid IS NULL THEN RAISE EXCEPTION 'Sign in to apply'; END IF;
  IF _type NOT IN ('host','dj','label') THEN RAISE EXCEPTION 'This account type does not need an application'; END IF;
  IF _data IS NULL OR jsonb_typeof(_data) <> 'object' THEN RAISE EXCEPTION 'Application details are required'; END IF;
  SELECT * INTO app FROM public.account_applications WHERE user_id = uid AND account_type = _type FOR UPDATE;
  IF app.id IS NOT NULL THEN
    IF app.status IN ('approved','suspended') THEN RAISE EXCEPTION 'This application has already been decided'; END IF;
    act := 'resubmitted';
  END IF;
  BEGIN dob := (_data ->> 'date_of_birth')::date; EXCEPTION WHEN others THEN dob := NULL; END;
  INSERT INTO public.account_applications(user_id, account_type, status, legal_first_name, legal_last_name, date_of_birth, country, state_province, details)
  VALUES (uid, _type, 'pending_review', left(_data ->> 'legal_first_name', 100), left(_data ->> 'legal_last_name', 100), dob,
    left(_data ->> 'country', 100), left(_data ->> 'state_province', 100), public.account_application_details(_data))
  ON CONFLICT (user_id, account_type) DO UPDATE SET
    status = 'pending_review',
    legal_first_name = COALESCE(NULLIF(EXCLUDED.legal_first_name, ''), public.account_applications.legal_first_name),
    legal_last_name = COALESCE(NULLIF(EXCLUDED.legal_last_name, ''), public.account_applications.legal_last_name),
    date_of_birth = COALESCE(EXCLUDED.date_of_birth, public.account_applications.date_of_birth),
    country = COALESCE(NULLIF(EXCLUDED.country, ''), public.account_applications.country),
    state_province = COALESCE(NULLIF(EXCLUDED.state_province, ''), public.account_applications.state_province),
    details = public.account_applications.details || EXCLUDED.details,
    updated_at = now()
  RETURNING id INTO app_id;
  INSERT INTO public.account_application_events(application_id, user_id, actor_id, action) VALUES (app_id, uid, uid, act);
  RETURN app_id;
END $$;
REVOKE ALL ON FUNCTION public.submit_account_application(text, jsonb) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.submit_account_application(text, jsonb) TO authenticated;

CREATE OR REPLACE FUNCTION public.get_my_account_verification()
RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public AS $$
DECLARE uid uuid := auth.uid(); confirmed boolean; result jsonb;
BEGIN
  IF uid IS NULL THEN RETURN '[]'::jsonb; END IF;
  SELECT u.email_confirmed_at IS NOT NULL INTO confirmed FROM auth.users u WHERE u.id = uid;
  SELECT coalesce(jsonb_agg(jsonb_build_object(
    'id', a.id, 'account_type', a.account_type, 'status', a.status,
    'display_status', CASE
      WHEN a.status IN ('approved','rejected','suspended') THEN a.status
      WHEN NOT coalesce(confirmed, false) THEN 'email_verification_pending'
      WHEN a.status = 'info_requested' OR coalesce(array_length(public.account_application_missing(a), 1), 0) > 0 THEN 'incomplete_registration'
      WHEN a.status = 'in_review' THEN 'pending_admin_approval'
      ELSE 'submitted_for_review' END,
    'message', a.review_note, 'missing', to_jsonb(public.account_application_missing(a)),
    'legal_first_name', a.legal_first_name, 'legal_last_name', a.legal_last_name, 'date_of_birth', a.date_of_birth,
    'country', a.country, 'state_province', a.state_province, 'details', a.details,
    'submitted_at', a.created_at, 'updated_at', a.updated_at) ORDER BY a.created_at), '[]'::jsonb)
  INTO result FROM public.account_applications a WHERE a.user_id = uid AND a.account_type <> 'listener';
  RETURN result;
END $$;
REVOKE ALL ON FUNCTION public.get_my_account_verification() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.get_my_account_verification() TO authenticated;

-- New labels need an approved label application; existing owners and admins are unaffected.
CREATE OR REPLACE FUNCTION public.labels_require_verified_owner()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE uid uuid := auth.uid();
BEGIN
  IF uid IS NULL THEN RETURN NEW; END IF;
  IF public.has_role(uid, 'admin')
     OR EXISTS (SELECT 1 FROM public.labels l WHERE l.owner_id = NEW.owner_id)
     OR EXISTS (SELECT 1 FROM public.account_applications a WHERE a.user_id = NEW.owner_id AND a.account_type = 'label' AND a.status = 'approved') THEN
    RETURN NEW;
  END IF;
  RAISE EXCEPTION 'Label verification is required before creating a label. Apply under Settings, Verification.';
END $$;
REVOKE ALL ON FUNCTION public.labels_require_verified_owner() FROM PUBLIC, anon, authenticated;
DROP TRIGGER IF EXISTS labels_require_verified_owner ON public.labels;
CREATE TRIGGER labels_require_verified_owner BEFORE INSERT ON public.labels
  FOR EACH ROW EXECUTE FUNCTION public.labels_require_verified_owner();

CREATE POLICY "Applicants upload own verification documents" ON storage.objects
  FOR INSERT TO authenticated
  WITH CHECK (bucket_id = 'verification-documents' AND (storage.foldername(name))[1] = (SELECT auth.uid())::text);
CREATE POLICY "Applicants and admins read verification documents" ON storage.objects
  FOR SELECT TO authenticated
  USING (bucket_id = 'verification-documents'
    AND ((storage.foldername(name))[1] = (SELECT auth.uid())::text OR (SELECT public.has_role((SELECT auth.uid()), 'admin'))));