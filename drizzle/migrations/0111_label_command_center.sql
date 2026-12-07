-- ============================================================================
-- Record Label Command Center
--   * label_contracts: private agreements between a label and its roster
--   * get_label_stream_stats: qualified-stream analytics for a label roster
--   * get_label_royalty_history: monthly earnings history for a label roster
--   * storage policies for the private label-contracts bucket
-- Nothing here changes existing label, royalty, distribution or billing data.
-- ============================================================================

-- ---------------------------------------------------------------------------
-- 1. Label contracts
-- ---------------------------------------------------------------------------
CREATE TABLE public.label_contracts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  label_id uuid NOT NULL REFERENCES public.labels(id) ON DELETE CASCADE,
  artist_id uuid,
  title text NOT NULL CHECK (length(btrim(title)) BETWEEN 1 AND 200),
  kind text NOT NULL DEFAULT 'recording'
    CHECK (kind IN ('recording','distribution','publishing','management','licensing','other')),
  file_path text,
  file_name text,
  file_size bigint,
  status text NOT NULL DEFAULT 'draft'
    CHECK (status IN ('draft','pending_signature','active','expired','terminated')),
  label_signed_at timestamptz,
  artist_signed_at timestamptz,
  effective_date date,
  expiry_date date,
  renewal_date date,
  notes text,
  created_by uuid NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX label_contracts_label_idx ON public.label_contracts(label_id, created_at DESC);
CREATE INDEX label_contracts_artist_idx ON public.label_contracts(artist_id) WHERE artist_id IS NOT NULL;

GRANT SELECT, INSERT, UPDATE, DELETE ON public.label_contracts TO authenticated;
GRANT ALL ON public.label_contracts TO service_role;

ALTER TABLE public.label_contracts ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Label team reads contracts" ON public.label_contracts FOR SELECT TO authenticated
  USING (public.has_label_access(label_id, auth.uid(), ARRAY['owner','manager','anr']));
CREATE POLICY "Roster artists read own contracts" ON public.label_contracts FOR SELECT TO authenticated
  USING (artist_id IS NOT NULL AND artist_id = auth.uid());
CREATE POLICY "Label managers create contracts" ON public.label_contracts FOR INSERT TO authenticated
  WITH CHECK (public.has_label_access(label_id, auth.uid(), ARRAY['owner','manager']));
CREATE POLICY "Label team or signed artist updates contracts" ON public.label_contracts FOR UPDATE TO authenticated
  USING (
    public.has_label_access(label_id, auth.uid(), ARRAY['owner','manager'])
    OR (artist_id IS NOT NULL AND artist_id = auth.uid())
  );
CREATE POLICY "Label managers delete contracts" ON public.label_contracts FOR DELETE TO authenticated
  USING (public.has_label_access(label_id, auth.uid(), ARRAY['owner','manager']));

-- A contract may only be stored inside its own label's storage folder.
CREATE OR REPLACE FUNCTION public.label_contract_path_guard()
RETURNS trigger LANGUAGE plpgsql SECURITY INVOKER SET search_path = public AS $$
BEGIN
  IF current_user = 'authenticated'
     AND NEW.file_path IS NOT NULL
     AND split_part(NEW.file_path, '/', 1) IS DISTINCT FROM NEW.label_id::text THEN
    RAISE EXCEPTION 'Contract files must live inside the label folder';
  END IF;
  RETURN NEW;
END $$;

DROP TRIGGER IF EXISTS label_contract_path_guard ON public.label_contracts;
CREATE TRIGGER label_contract_path_guard BEFORE INSERT OR UPDATE ON public.label_contracts
FOR EACH ROW EXECUTE FUNCTION public.label_contract_path_guard();

-- Signature honesty: each side confirms only its own signature, and a contract
-- is never marked active before the people who must sign have actually signed.
CREATE OR REPLACE FUNCTION public.label_contract_signature_guard()
RETURNS trigger LANGUAGE plpgsql SECURITY INVOKER SET search_path = public AS $$
DECLARE
  is_manager boolean;
  is_artist boolean;
BEGIN
  IF current_user <> 'authenticated' THEN RETURN NEW; END IF;

  is_manager := public.has_label_access(NEW.label_id, auth.uid(), ARRAY['owner','manager']);
  is_artist := NEW.artist_id IS NOT NULL AND NEW.artist_id = auth.uid();

  IF TG_OP = 'INSERT' THEN
    IF NOT is_manager THEN RAISE EXCEPTION 'Only a label owner or manager can create contracts'; END IF;
    IF NEW.status <> 'draft' THEN RAISE EXCEPTION 'A new contract must start as a draft'; END IF;
    IF NEW.label_signed_at IS NOT NULL OR NEW.artist_signed_at IS NOT NULL THEN
      RAISE EXCEPTION 'A new contract cannot be pre-signed';
    END IF;
    RETURN NEW;
  END IF;

  IF NOT is_manager THEN
    IF NOT is_artist
       OR NEW.title IS DISTINCT FROM OLD.title
       OR NEW.kind IS DISTINCT FROM OLD.kind
       OR NEW.status IS DISTINCT FROM OLD.status
       OR NEW.file_path IS DISTINCT FROM OLD.file_path
       OR NEW.file_name IS DISTINCT FROM OLD.file_name
       OR NEW.artist_id IS DISTINCT FROM OLD.artist_id
       OR NEW.effective_date IS DISTINCT FROM OLD.effective_date
       OR NEW.expiry_date IS DISTINCT FROM OLD.expiry_date
       OR NEW.renewal_date IS DISTINCT FROM OLD.renewal_date
       OR NEW.notes IS DISTINCT FROM OLD.notes
       OR NEW.label_signed_at IS DISTINCT FROM OLD.label_signed_at THEN
      RAISE EXCEPTION 'A roster artist can only confirm their own signature';
    END IF;
  END IF;

  IF NOT is_artist AND NEW.artist_signed_at IS DISTINCT FROM OLD.artist_signed_at THEN
    RAISE EXCEPTION 'Only the named artist can confirm their own signature';
  END IF;
  IF NOT is_manager AND NEW.label_signed_at IS DISTINCT FROM OLD.label_signed_at THEN
    RAISE EXCEPTION 'Only a label owner or manager can confirm the label signature';
  END IF;

  IF NEW.status = 'active' AND (NEW.label_signed_at IS NULL OR (NEW.artist_id IS NOT NULL AND NEW.artist_signed_at IS NULL)) THEN
    RAISE EXCEPTION 'A contract becomes active only after both parties have signed';
  END IF;

  RETURN NEW;
END $$;

DROP TRIGGER IF EXISTS label_contract_signature_guard ON public.label_contracts;
CREATE TRIGGER label_contract_signature_guard BEFORE INSERT OR UPDATE ON public.label_contracts
FOR EACH ROW EXECUTE FUNCTION public.label_contract_signature_guard();

-- ---------------------------------------------------------------------------
-- 2. Qualified-stream analytics for a label roster
-- ---------------------------------------------------------------------------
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
    'tracks', COALESCE((SELECT jsonb_agg(jsonb_build_object('id', id, 'title', title, 'coverUrl', cover_url, 'artistId', artist_user_id, 'streams', streams, 'fullListens', full_listens) ORDER BY streams DESC) FROM (SELECT * FROM by_track ORDER BY streams DESC LIMIT 40) t), '[]'::jsonb)
  ) INTO v_result;

  RETURN COALESCE(v_result, '{}'::jsonb);
END $$;

REVOKE ALL ON FUNCTION public.get_label_stream_stats(uuid, integer) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.get_label_stream_stats(uuid, integer) TO authenticated, service_role;

-- ---------------------------------------------------------------------------
-- 3. Monthly royalty history for a label roster
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.get_label_royalty_history(_label_id uuid)
RETURNS TABLE(month text, total_cents bigint, paid_cents bigint, pending_cents bigint, streams bigint)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT to_char(r.month, 'YYYY-MM') AS month,
         COALESCE(SUM(r.payout_amount_cents), 0)::bigint AS total_cents,
         COALESCE(SUM(r.payout_amount_cents) FILTER (WHERE r.status = 'paid'), 0)::bigint AS paid_cents,
         COALESCE(SUM(r.payout_amount_cents) FILTER (WHERE r.status <> 'paid'), 0)::bigint AS pending_cents,
         COALESCE(SUM(r.raw_streams), 0)::bigint AS streams
  FROM public.artist_royalties r
  JOIN public.label_artists la
    ON la.artist_id = r.artist_id
   AND la.label_id = _label_id
   AND la.status = 'active'
  WHERE public.has_label_access(_label_id, auth.uid(), ARRAY['owner','manager','finance'])
  GROUP BY r.month
  ORDER BY r.month;
$$;

REVOKE ALL ON FUNCTION public.get_label_royalty_history(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.get_label_royalty_history(uuid) TO authenticated, service_role;

-- ---------------------------------------------------------------------------
-- 4. Private contract files
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.label_contract_folder_owner(_path text)
RETURNS uuid
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT CASE
    WHEN split_part(COALESCE(_path, ''), '/', 1)
         ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
    THEN split_part(_path, '/', 1)::uuid
    ELSE NULL
  END
$$;

REVOKE ALL ON FUNCTION public.label_contract_folder_owner(text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.label_contract_folder_owner(text) TO authenticated, service_role;

CREATE POLICY "Label managers upload contract files" ON storage.objects FOR INSERT TO authenticated
WITH CHECK (
  bucket_id = 'label-contracts'
  AND public.has_label_access(public.label_contract_folder_owner(name), auth.uid(), ARRAY['owner','manager'])
);

CREATE POLICY "Label team reads contract files" ON storage.objects FOR SELECT TO authenticated
USING (
  bucket_id = 'label-contracts'
  AND public.has_label_access(public.label_contract_folder_owner(name), auth.uid(), ARRAY['owner','manager','anr'])
);

CREATE POLICY "Signed artists read own contract files" ON storage.objects FOR SELECT TO authenticated
USING (
  bucket_id = 'label-contracts'
  AND EXISTS (
    SELECT 1 FROM public.label_contracts c
    WHERE c.id::text = split_part(name, '/', 2)
      AND c.artist_id = auth.uid()
  )
);

CREATE POLICY "Label managers delete contract files" ON storage.objects FOR DELETE TO authenticated
USING (
  bucket_id = 'label-contracts'
  AND public.has_label_access(public.label_contract_folder_owner(name), auth.uid(), ARRAY['owner','manager'])
);
