-- Run AFTER 53_roles_step2_access.sql. Additive; safe to run more than once. Take a backup first.
-- 1. a submitted report keeps a printable copy (so the reader can OPEN it, not only approve/return it)
-- 2. annual unit plans can be submitted (kind = 'annual')
-- 3. Admin, Administration and the Department Head of that teacher can see, approve and return submissions
--    (nobody can answer their own submission)

alter table public.report_submissions add column if not exists html text;

-- allow the new kind: drop any old check that limits "kind", then add the wider one
do $$
declare c record;
begin
  for c in
    select conname from pg_constraint
    where conrelid = 'public.report_submissions'::regclass and contype = 'c'
      and pg_get_constraintdef(oid) ilike '%kind%'
  loop
    execute format('alter table public.report_submissions drop constraint %I', c.conname);
  end loop;
end $$;
alter table public.report_submissions
  add constraint report_submissions_kind_check check (kind in ('monthly', 'daily', 'annual'));

-- who may READ submissions (added next to the existing policies; policies are OR-ed)
drop policy if exists report_submissions_oversight_read on public.report_submissions;
create policy report_submissions_oversight_read on public.report_submissions
  for select to authenticated using (public.can_view_teacher(teacher_id));

-- who may ANSWER: one controlled function instead of a wide UPDATE permission
create or replace function public.submission_respond(_id uuid, _status text, _note text)
returns void language plpgsql security definer set search_path = public as $$
declare t uuid;
begin
  if _status not in ('approved', 'returned') then raise exception 'Invalid status'; end if;
  select teacher_id into t from public.report_submissions where id = _id;
  if t is null then raise exception 'Report not found'; end if;
  if t = auth.uid() or not public.can_view_teacher(t) then raise exception 'Not allowed'; end if;
  update public.report_submissions
     set status = _status,
         response_note = nullif(trim(coalesce(_note, '')), ''),
         responded_by = auth.uid(),
         responded_at = now()
   where id = _id and status = 'submitted';
  if not found then raise exception 'This report was already answered'; end if;
end $$;
revoke all on function public.submission_respond(uuid, text, text) from public, anon;
grant execute on function public.submission_respond(uuid, text, text) to authenticated;

notify pgrst, 'reload schema';
