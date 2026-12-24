CREATE TABLE public.native_push_devices (id uuid PRIMARY KEY DEFAULT gen_random_uuid(),user_id uuid NOT NULL,token text NOT NULL UNIQUE CHECK(token ~ '^[a-fA-F0-9]{64,200}$'),enabled boolean NOT NULL DEFAULT true,created_at timestamptz NOT NULL DEFAULT now());
GRANT SELECT,INSERT,UPDATE,DELETE ON public.native_push_devices TO authenticated;
GRANT ALL ON public.native_push_devices TO service_role;
ALTER TABLE public.native_push_devices ENABLE ROW LEVEL SECURITY;
CREATE INDEX native_push_devices_user_idx ON public.native_push_devices(user_id);
CREATE POLICY "Own native devices read" ON public.native_push_devices FOR SELECT TO authenticated USING(user_id=(select auth.uid()));
CREATE POLICY "Own native devices insert" ON public.native_push_devices FOR INSERT TO authenticated WITH CHECK(user_id=(select auth.uid()));
CREATE POLICY "Own native devices update" ON public.native_push_devices FOR UPDATE TO authenticated USING(user_id=(select auth.uid())) WITH CHECK(user_id=(select auth.uid()));
CREATE POLICY "Own native devices delete" ON public.native_push_devices FOR DELETE TO authenticated USING(user_id=(select auth.uid()));
CREATE TABLE public.native_push_deliveries(notification_id uuid NOT NULL REFERENCES public.notifications(id) ON DELETE CASCADE,device_id uuid NOT NULL REFERENCES public.native_push_devices(id) ON DELETE CASCADE,status text NOT NULL DEFAULT 'sending' CHECK(status IN ('sending','sent','failed','expired')),response_code integer,created_at timestamptz NOT NULL DEFAULT now(),finished_at timestamptz,PRIMARY KEY(notification_id,device_id));
GRANT ALL ON public.native_push_deliveries TO service_role;
ALTER TABLE public.native_push_deliveries ENABLE ROW LEVEL SECURITY;
CREATE OR REPLACE FUNCTION public.wake_notification_push() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=public,pg_temp AS $$
DECLARE job uuid;
BEGIN
IF NOT EXISTS(SELECT 1 FROM public.web_push_subscriptions WHERE user_id=NEW.user_id AND enabled) AND NOT EXISTS(SELECT 1 FROM public.native_push_devices WHERE user_id=NEW.user_id AND enabled) THEN RETURN NEW; END IF;
INSERT INTO public.notification_push_jobs(notification_id) VALUES(NEW.id) RETURNING id INTO job;
PERFORM net.http_post(url:='https://project--27e4a45a-5178-4d5c-983d-86a01b3c0985.lovable.app/api/public/hooks/push-notification',headers:=jsonb_build_object('Content-Type','application/json','Authorization','Bearer '||job::text),body:='{}'::jsonb,timeout_milliseconds:=10000);
RETURN NEW;
EXCEPTION WHEN OTHERS THEN RETURN NEW;
END $$;
REVOKE ALL ON FUNCTION public.wake_notification_push() FROM PUBLIC,anon,authenticated;