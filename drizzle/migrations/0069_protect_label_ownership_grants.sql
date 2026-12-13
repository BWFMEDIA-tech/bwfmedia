CREATE OR REPLACE FUNCTION public.label_owner_grant_guard()
RETURNS trigger LANGUAGE plpgsql SET search_path = public AS $$
BEGIN
  IF current_user = 'authenticated' THEN
    IF TG_OP = 'UPDATE' AND (NEW.label_id IS DISTINCT FROM OLD.label_id OR (TG_TABLE_NAME = 'label_members' AND NEW.user_id IS DISTINCT FROM OLD.user_id)) THEN
      RAISE EXCEPTION 'Label membership identity cannot be changed';
    END IF;
    IF TG_OP = 'DELETE' THEN
      IF OLD.role::text = 'owner' AND NOT public.has_label_access(OLD.label_id, auth.uid(), ARRAY['owner']) THEN
        RAISE EXCEPTION 'Only a label owner can change ownership';
      END IF;
      RETURN OLD;
    END IF;
    IF (NEW.role::text = 'owner' OR (TG_OP = 'UPDATE' AND OLD.role::text = 'owner'))
       AND NOT public.has_label_access(NEW.label_id, auth.uid(), ARRAY['owner']) THEN
      RAISE EXCEPTION 'Only a label owner can grant or change ownership';
    END IF;
  END IF;
  RETURN NEW;
END $$;
DROP TRIGGER IF EXISTS label_members_owner_guard ON public.label_members;
CREATE TRIGGER label_members_owner_guard BEFORE INSERT OR UPDATE OR DELETE ON public.label_members FOR EACH ROW EXECUTE FUNCTION public.label_owner_grant_guard();
DROP TRIGGER IF EXISTS label_invites_owner_guard ON public.label_invites;
CREATE TRIGGER label_invites_owner_guard BEFORE INSERT OR UPDATE OR DELETE ON public.label_invites FOR EACH ROW EXECUTE FUNCTION public.label_owner_grant_guard();
CREATE OR REPLACE FUNCTION public.accept_label_invite(_code text)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE _inv public.label_invites; _uid uuid := auth.uid();
BEGIN
  IF _uid IS NULL THEN RAISE EXCEPTION 'not authenticated'; END IF;
  SELECT * INTO _inv FROM public.label_invites WHERE code = _code FOR UPDATE;
  IF _inv.id IS NULL THEN RAISE EXCEPTION 'invite not found'; END IF;
  IF _inv.status <> 'pending' THEN RAISE EXCEPTION 'invite already used'; END IF;
  IF _inv.expires_at < now() THEN RAISE EXCEPTION 'invite expired'; END IF;
  IF _inv.kind <> 'artist' AND _inv.role::text = 'owner'
     AND NOT public.has_label_access(_inv.label_id, _inv.created_by, ARRAY['owner']) THEN
    RAISE EXCEPTION 'Only a label owner can grant ownership';
  END IF;
  IF _inv.kind = 'artist' THEN
    INSERT INTO public.label_artists (label_id, artist_id, status, invited_by)
    VALUES (_inv.label_id, _uid, 'active', _inv.created_by)
    ON CONFLICT (label_id, artist_id) DO UPDATE SET status = 'active', updated_at = now();
  ELSE
    INSERT INTO public.label_members (label_id, user_id, role)
    VALUES (_inv.label_id, _uid, _inv.role)
    ON CONFLICT (label_id, user_id) DO UPDATE SET role = EXCLUDED.role, updated_at = now()
    WHERE public.label_members.role::text <> 'owner' OR EXCLUDED.role::text = 'owner';
  END IF;
  UPDATE public.label_invites SET status = 'accepted', accepted_by = _uid, updated_at = now() WHERE id = _inv.id;
  RETURN jsonb_build_object('ok', true, 'label_id', _inv.label_id, 'kind', _inv.kind);
END $$;
REVOKE EXECUTE ON FUNCTION public.accept_label_invite(text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.accept_label_invite(text) TO authenticated, service_role;