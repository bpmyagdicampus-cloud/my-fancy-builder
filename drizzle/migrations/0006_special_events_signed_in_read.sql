DROP POLICY IF EXISTS special_events_read ON public.special_events;
CREATE POLICY special_events_read ON public.special_events FOR SELECT TO authenticated USING ((select auth.uid()) IS NOT NULL);