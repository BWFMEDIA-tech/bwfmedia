CREATE OR REPLACE FUNCTION public.label_owner_grant_guard()
RETURNS trigger LANGUAGE plpgsql SET search_path = public AS $$
BEGIN
  IF current_user = 'authenticated' THEN
    IF TG_OP = 'UPDATE' AND (NEW.label_id IS DISTINCT FROM OLD.label_id OR (TG_TABLE_NAME = 'label_members' AND (to_jsonb(NEW)->>'user_id') IS DISTINCT FROM (to_jsonb(OLD)->>'user_id'))) THEN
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