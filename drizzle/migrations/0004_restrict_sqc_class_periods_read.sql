DROP POLICY "sqc class periods readable by signed-in users" ON public.sqc_class_periods;
CREATE POLICY "sqc class periods readable by staff and class members" ON public.sqc_class_periods
FOR SELECT TO authenticated
USING ((select public.is_staff_user()) OR public.sqc_is_member(class_id));