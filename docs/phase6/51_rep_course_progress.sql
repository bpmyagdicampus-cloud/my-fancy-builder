-- BATCH 13: REPRESENTATIVES SEE COURSE COMPLETION FOR THEIR OWN SUBJECTS ONLY
-- Each teacher's Home publishes the course completion of their classes here (one row per class).
-- A class representative (or administrator) reads them through rep_course_progress(), which returns
-- only the classes whose subject and code the representative may report on (sqc_class_subjects()).
-- Run once in the Supabase SQL editor, after 34_sqc_scope.sql (which defines sqc_class_subjects).

create table if not exists public.teacher_course_progress (
  teacher_id     uuid not null default auth.uid() references auth.users (id) on delete cascade,
  teacher_name   text not null default '',
  class_name     text not null,
  subject        text not null default '',
  code           text not null default '',
  total_lh       numeric not null default 0,
  taught_lh      numeric not null default 0,
  pct            integer not null default 0,
  classes_taken  integer not null default 0,
  updated_at     timestamptz not null default now(),
  primary key (teacher_id, class_name, subject, code)
);

alter table public.teacher_course_progress enable row level security;
grant select, insert, delete on public.teacher_course_progress to authenticated;

drop policy if exists tcp_owner_all on public.teacher_course_progress;
create policy tcp_owner_all on public.teacher_course_progress
  for all to authenticated
  using (teacher_id = auth.uid())
  with check (teacher_id = auth.uid());

drop policy if exists tcp_admin_read on public.teacher_course_progress;
create policy tcp_admin_read on public.teacher_course_progress
  for select to authenticated
  using (public.has_role(auth.uid(), 'admin'));

create or replace function public.rep_course_progress()
returns table (
  teacher_name text, class_name text, subject text, code text,
  total_lh numeric, taught_lh numeric, pct integer, classes_taken integer
)
language plpgsql stable security definer set search_path = public as $$
begin
  if not (public.has_role(auth.uid(), 'admin')
          or exists (select 1 from public.sqc_members m where m.user_id = auth.uid() and m.is_rep)) then
    raise exception 'Not allowed';
  end if;
  return query
    select p.teacher_name, p.class_name, p.subject, p.code,
           p.total_lh, p.taught_lh, p.pct, p.classes_taken
    from public.teacher_course_progress p
    where exists (
      select 1 from public.sqc_class_subjects() s
      where s.teacher_id = p.teacher_id
        and lower(trim(s.subject)) = lower(trim(p.subject))
        and lower(trim(s.code)) = lower(trim(p.code))
    )
    order by p.subject, p.class_name;
end $$;

revoke all on function public.rep_course_progress() from public, anon;
grant execute on function public.rep_course_progress() to authenticated;
