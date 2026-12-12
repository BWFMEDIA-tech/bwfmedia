ALTER TABLE public.videos
  ADD COLUMN IF NOT EXISTS review_status text NOT NULL DEFAULT 'approved',
  ADD COLUMN IF NOT EXISTS video_type text,
  ADD COLUMN IF NOT EXISTS track_id uuid REFERENCES public.play_tracks(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS project_notes text,
  ADD COLUMN IF NOT EXISTS rights_confirmed_at timestamptz,
  ADD COLUMN IF NOT EXISTS rejection_reason text,
  ADD COLUMN IF NOT EXISTS reviewed_at timestamptz,
  ADD COLUMN IF NOT EXISTS reviewed_by uuid;

UPDATE public.videos SET review_status = 'removed' WHERE is_published = false;

ALTER TABLE public.videos ALTER COLUMN review_status SET DEFAULT 'pending_review';
ALTER TABLE public.videos ADD CONSTRAINT videos_review_status_check
  CHECK (review_status IN ('pending_review','approved','rejected','needs_revision','removed'));

CREATE INDEX IF NOT EXISTS videos_review_status_idx ON public.videos (review_status, created_at DESC);
CREATE INDEX IF NOT EXISTS videos_track_id_idx ON public.videos (track_id);

CREATE OR REPLACE FUNCTION public.videos_review_guard()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  privileged boolean := auth.uid() IS NULL OR public.has_role(auth.uid(), 'admin'::public.app_role);
BEGIN
  IF NEW.track_id IS NOT NULL AND (TG_OP = 'INSERT' OR NEW.track_id IS DISTINCT FROM OLD.track_id)
     AND NOT EXISTS (SELECT 1 FROM public.play_tracks t WHERE t.id = NEW.track_id AND t.artist_user_id = NEW.user_id) THEN
    RAISE EXCEPTION 'You can only link a song from your own library' USING ERRCODE = '42501';
  END IF;

  IF TG_OP = 'INSERT' THEN
    IF privileged THEN
      IF NEW.is_published THEN NEW.review_status := 'approved'; END IF;
    ELSE
      NEW.is_published := false;
      NEW.review_status := 'pending_review';
      NEW.rejection_reason := NULL;
      NEW.reviewed_at := NULL;
      NEW.reviewed_by := NULL;
    END IF;
    RETURN NEW;
  END IF;

  IF privileged THEN RETURN NEW; END IF;

  NEW.rejection_reason := OLD.rejection_reason;
  NEW.reviewed_at := OLD.reviewed_at;
  NEW.reviewed_by := OLD.reviewed_by;

  IF NEW.storage_path IS DISTINCT FROM OLD.storage_path THEN
    NEW.review_status := 'pending_review';
    NEW.is_published := false;
  ELSIF NEW.review_status IS DISTINCT FROM OLD.review_status THEN
    IF OLD.review_status IN ('needs_revision','rejected') AND NEW.review_status = 'pending_review' THEN
      NEW.is_published := false;
    ELSE
      RAISE EXCEPTION 'Only Tunevio reviewers can change a video''s review status' USING ERRCODE = '42501';
    END IF;
  ELSIF NEW.is_published AND OLD.review_status <> 'approved' THEN
    NEW.is_published := false;
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS videos_review_guard ON public.videos;
CREATE TRIGGER videos_review_guard BEFORE INSERT OR UPDATE ON public.videos
  FOR EACH ROW EXECUTE FUNCTION public.videos_review_guard();

CREATE OR REPLACE FUNCTION public.videos_notify_submitted()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF NEW.review_status = 'pending_review' AND (TG_OP = 'INSERT' OR OLD.review_status <> 'pending_review') THEN
    BEGIN
      INSERT INTO public.notifications (user_id, type, title, body, link)
      VALUES (NEW.user_id, 'video_review', 'Video submitted for review',
        '"' || NEW.title || '" is with the Tunevio team. It goes live once approved.', '/videos');
    EXCEPTION WHEN OTHERS THEN NULL;
    END;
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS videos_notify_submitted ON public.videos;
CREATE TRIGGER videos_notify_submitted AFTER INSERT OR UPDATE ON public.videos
  FOR EACH ROW EXECUTE FUNCTION public.videos_notify_submitted();

REVOKE EXECUTE ON FUNCTION public.videos_review_guard() FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.videos_notify_submitted() FROM PUBLIC, anon, authenticated;