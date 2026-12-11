CREATE TABLE public.r2_media_uploads (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 owner_id uuid NOT NULL,
 bucket text NOT NULL CHECK (bucket IN ('artist-audio','avatars','videos','store-products','event-flyers','announcement-media','distribution-assets')),
 object_path text NOT NULL,
 r2_bucket text NOT NULL CHECK (r2_bucket = 'tunevioapp-vault'),
 reference text NOT NULL UNIQUE,
 expected_size bigint NOT NULL CHECK (expected_size > 0 AND expected_size <= 2147483648),
 content_type text NOT NULL,
 state text NOT NULL DEFAULT 'pending' CHECK (state IN ('pending','verified','discarded')),
 verified_size bigint,
 verified_etag text,
 created_at timestamptz NOT NULL DEFAULT now(),
 expires_at timestamptz NOT NULL,
 verified_at timestamptz,
 CHECK (reference = 'r2://' || bucket || '/' || object_path),
 CHECK ((bucket = 'artist-audio' AND object_path LIKE 'play/' || owner_id::text || '/%') OR (bucket <> 'artist-audio' AND object_path LIKE owner_id::text || '/%')),
 CHECK (object_path !~ '(^|/)\.\.?(/|$)' AND object_path !~ '[%\\?#]' AND length(object_path) <= 1024),
 CHECK (state <> 'verified' OR (verified_size = expected_size AND verified_etag IS NOT NULL AND verified_at IS NOT NULL))
);
GRANT SELECT ON public.r2_media_uploads TO authenticated;
GRANT ALL ON public.r2_media_uploads TO service_role;
ALTER TABLE public.r2_media_uploads ENABLE ROW LEVEL SECURITY;
CREATE POLICY r2_upload_owner_read ON public.r2_media_uploads FOR SELECT TO authenticated USING (owner_id = (SELECT auth.uid()));
CREATE INDEX r2_media_uploads_owner_created_idx ON public.r2_media_uploads(owner_id,created_at DESC);
COMMENT ON TABLE public.r2_media_uploads IS 'Private upload staging metadata only. Verified bytes do not publish media, grant catalog access or change legacy references.';