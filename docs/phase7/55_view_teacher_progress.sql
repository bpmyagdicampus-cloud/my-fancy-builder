-- Run AFTER 53_roles_step2_access.sql (and 54). Additive; safe to run more than once. Take a backup first.
-- 1. report_progress   : per teacher and class/subject - course LH, LH done till a date, classes taken, not held
-- 2. open_teacher_readonly : lets Admin / Administration / Department Head LOOK at a teacher's diary and reports
--    (read-only in the app). Notes and reminders are removed here, in the database, so nobody else ever receives them.

create or replace function public.report_progress(_upto text default null, _teachers uuid[] default null)
returns table (
  teacher_id uuid, teacher_name text, dept text, class_id text, class_name text, subject text, code text,
  total_lh numeric, done_lh numeric, entries int, not_held int, last_date text)
language plpgsql stable security definer set search_path = public as $$
begin
  if not (public.has_role(auth.uid(), 'admin') or public.has_role(auth.uid(), 'administration')
          or exists (select 1 from public.department_heads h where h.user_id = auth.uid())) then
    raise exception 'Not allowed';
  end if;
  return query
    select t.teacher_id,
           coalesce(nullif(trim(p.name), ''), 'Teacher'),
           coalesce(p.dept, ''),
           coalesce(c->>'id', ''), coalesce(c->>'name', ''), coalesce(c->>'subject', ''), coalesce(c->>'code', ''),
           coalesce(nullif(c->>'totalLh', '')::numeric, 0),
           coalesce(sum(coalesce(nullif(e->>'lh', '')::numeric, 0)), 0),
           count(e)::int,
           (count(e) filter (where nullif(e->>'notHeld', '') is not null))::int,
           max(e->>'date')
    from public.teacher_data t
    join public.profiles p on p.id = t.teacher_id
    cross join lateral jsonb_array_elements(
      case when jsonb_typeof(t.content->'classes') = 'array' then t.content->'classes' else '[]'::jsonb end) c
    left join lateral jsonb_array_elements(
      case when jsonb_typeof(t.content->'diary') = 'array' then t.content->'diary' else '[]'::jsonb end) e
      on (e->>'classId') = (c->>'id') and (_upto is null or (e->>'date') <= _upto)
    where public.can_view_teacher(t.teacher_id)
      and (_teachers is null or t.teacher_id = any(_teachers))
      and coalesce(c->>'closed', 'false') <> 'true'
    group by t.teacher_id, p.name, p.dept, c
    order by 2, 5;
end $$;

create or replace function public.open_teacher_readonly(_teacher uuid) returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare r record; prof jsonb;
begin
  if _teacher = auth.uid() or not public.can_view_teacher(_teacher) then raise exception 'Not allowed'; end if;
  select content, version into r from public.teacher_data where teacher_id = _teacher;
  if not found then raise exception 'No diary found'; end if;
  select to_jsonb(p) into prof from public.profiles p where p.id = _teacher;
  return jsonb_build_object('profile', prof, 'content', (r.content - 'notes' - 'reminders'), 'version', r.version);
end $$;

revoke all on function public.report_progress(text, uuid[]), public.open_teacher_readonly(uuid) from public, anon;
grant execute on function public.report_progress(text, uuid[]), public.open_teacher_readonly(uuid) to authenticated;

notify pgrst, 'reload schema';
