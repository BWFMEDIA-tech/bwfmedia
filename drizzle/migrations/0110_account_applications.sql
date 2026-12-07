CREATE TABLE public.account_applications (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  account_type text NOT NULL CHECK (account_type IN ('artist','dj','host','label')),
  status text NOT NULL DEFAULT 'pending_review' CHECK (status IN ('pending_review','approved','rejected','info_requested')),
  legal_first_name text,
  legal_last_name text,
  date_of_birth date,
  country text,
  state_province text,
  details jsonb NOT NULL DEFAULT '{}'::jsonb,
  review_note text,
  reviewed_by uuid,
  reviewed_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (user_id, account_type)
);
CREATE INDEX account_applications_status_idx ON public.account_applications(status, created_at DESC);
GRANT SELECT ON public.account_applications TO authenticated;
GRANT ALL ON public.account_applications TO service_role;
ALTER TABLE public.account_applications ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Applicants read own application" ON public.account_applications FOR SELECT TO authenticated USING (auth.uid() = user_id);
CREATE POLICY "Admins read all applications" ON public.account_applications FOR SELECT TO authenticated USING (public.has_role(auth.uid(), 'admin'));

CREATE OR REPLACE FUNCTION public.capture_signup_application()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE a jsonb; t text; d jsonb := '{}'::jsonb; k text; dob date;
BEGIN
  a := NEW.raw_user_meta_data -> 'application';
  IF a IS NULL OR jsonb_typeof(a) <> 'object' THEN RETURN NEW; END IF;
  t := a ->> 'account_type';
  IF t NOT IN ('artist','dj','host','label') THEN RETURN NEW; END IF;
  FOREACH k IN ARRAY ARRAY['signed_status','rights_ack','years_experience','city','equipment','availability','hosting_bio','demo_link','label_name','website','business_type','roster_size','secondary_genre'] LOOP
    IF a ? k AND length(a ->> k) > 0 THEN d := d || jsonb_build_object(k, left(a ->> k, 500)); END IF;
  END LOOP;
  BEGIN dob := (a ->> 'date_of_birth')::date; EXCEPTION WHEN others THEN dob := NULL; END;
  INSERT INTO public.account_applications(user_id, account_type, legal_first_name, legal_last_name, date_of_birth, country, state_province, details)
  VALUES (NEW.id, t, left(a ->> 'legal_first_name', 100), left(a ->> 'legal_last_name', 100), dob, left(a ->> 'country', 100), left(a ->> 'state_province', 100), d)
  ON CONFLICT (user_id, account_type) DO NOTHING;
  RETURN NEW;
EXCEPTION WHEN others THEN
  RETURN NEW; -- never block signup
END $$;
REVOKE EXECUTE ON FUNCTION public.capture_signup_application() FROM public, anon, authenticated;
CREATE TRIGGER on_auth_user_capture_application AFTER INSERT ON auth.users FOR EACH ROW EXECUTE FUNCTION public.capture_signup_application();

CREATE OR REPLACE FUNCTION public.review_account_application(_id uuid, _decision text, _note text)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE app public.account_applications;
BEGIN
  IF NOT public.has_role(auth.uid(), 'admin') THEN RAISE EXCEPTION 'Forbidden'; END IF;
  IF _decision NOT IN ('approved','rejected','info_requested','pending_review') THEN RAISE EXCEPTION 'Invalid decision'; END IF;
  UPDATE public.account_applications SET status = _decision, review_note = left(_note, 1000), reviewed_by = auth.uid(), reviewed_at = now(), updated_at = now()
  WHERE id = _id RETURNING * INTO app;
  IF app.id IS NULL THEN RAISE EXCEPTION 'Application not found'; END IF;
  INSERT INTO public.admin_audit_log(actor_id, action, category, target_type, target_id, summary, metadata)
  VALUES (auth.uid(), 'application.' || _decision, 'admin', 'account_application', app.id::text,
    app.account_type || ' application ' || _decision, jsonb_build_object('user_id', app.user_id, 'note', left(_note, 1000)));
END $$;
REVOKE EXECUTE ON FUNCTION public.review_account_application(uuid, text, text) FROM public, anon;
GRANT EXECUTE ON FUNCTION public.review_account_application(uuid, text, text) TO authenticated;