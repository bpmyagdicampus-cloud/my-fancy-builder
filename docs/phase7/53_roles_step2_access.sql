-- STEP 2 of 2 (run AFTER 52_roles_step1_enum.sql has finished, and after phase5/30, phase6/40 and phase6/42).
-- Hierarchy:  admin  >  administration  >  department_head  >  teacher  >  student
-- Administration is READ-ONLY: it can see teachers' diaries/reports, department plans and SQC reports,
-- for the departments chosen for that person (no department chosen = every department). It changes nothing.
-- Additive; safe to run more than once. Take a backup first.

-- ---------------------------------------------------------------- 1. which departments an Administration user oversees
create table if not exists public.administration_scope (
  user_id uuid not null references auth.users(id) on delete cascade,
  department_id uuid not null references public.departments(id) on delete cascade,
  primary key (user_id, department_id)
);
alter table public.administration_scope enable row level security;
drop policy if exists administration_scope_read on public.administration_scope;
create policy administration_scope_read on public.administration_scope for select to authenticated
  using (user_id = auth.uid() or public.has_role(auth.uid(), 'admin'));
drop policy if exists administration_scope_admin on public.administration_scope;
create policy administration_scope_admin on public.administration_scope for all to authenticated
  using (public.has_role(auth.uid(), 'admin')) with check (public.has_role(auth.uid(), 'admin'));

-- ---------------------------------------------------------------- 2. Department Head role follows the department_heads table
create or replace function public.sync_department_head_role() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if tg_op = 'INSERT' then
    insert into public.user_roles (user_id, role) values (new.user_id, 'department_head') on conflict do nothing;
    return new;
  end if;
  if not exists (select 1 from public.department_heads h where h.user_id = old.user_id) then
    delete from public.user_roles where user_id = old.user_id and role = 'department_head';
  end if;
  return old;
end $$;
drop trigger if exists trg_sync_department_head_role on public.department_heads;
create trigger trg_sync_department_head_role after insert or delete on public.department_heads
  for each row execute function public.sync_department_head_role();
-- everyone who is already a department head gets the role now
insert into public.user_roles (user_id, role)
  select distinct user_id, 'department_head'::public.app_role from public.department_heads
  on conflict do nothing;

-- ---------------------------------------------------------------- 3. the one rule: "may I see this teacher?"
create or replace function public.administration_sees_dept(_dept uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select public.has_role(auth.uid(), 'administration') and (
    not exists (select 1 from public.administration_scope s where s.user_id = auth.uid())
    or exists (select 1 from public.administration_scope s where s.user_id = auth.uid() and s.department_id = _dept));
$$;

create or replace function public.can_view_teacher(_teacher uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select auth.uid() is not null and (
    _teacher = auth.uid()
    or public.has_role(auth.uid(), 'admin')
    or (public.has_role(auth.uid(), 'administration') and (
          not exists (select 1 from public.administration_scope s where s.user_id = auth.uid())
          or exists (
            select 1 from public.administration_scope s
            join public.departments d on d.id = s.department_id
            left join public.profiles p on p.id = _teacher
            where s.user_id = auth.uid()
              and (lower(trim(coalesce(p.dept, ''))) = lower(trim(d.name))
                   or exists (select 1 from public.department_heads h where h.user_id = _teacher and h.department_id = d.id)))))
    or exists (
      select 1 from public.department_heads mine
      join public.departments d on d.id = mine.department_id
      left join public.profiles p on p.id = _teacher
      where mine.user_id = auth.uid()
        and (lower(trim(coalesce(p.dept, ''))) = lower(trim(d.name))
             or exists (select 1 from public.department_heads h where h.user_id = _teacher and h.department_id = d.id)))
  );
$$;
revoke all on function public.administration_sees_dept(uuid), public.can_view_teacher(uuid) from public, anon;
grant execute on function public.administration_sees_dept(uuid), public.can_view_teacher(uuid) to authenticated;

-- ---------------------------------------------------------------- 4. department pages: Administration may READ (never write)
create or replace function public.dm_can_read(_dept uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select public.has_role(auth.uid(), 'admin')
      or public.can_manage_dept(_dept)
      or public.administration_sees_dept(_dept)
      or exists (
        select 1 from public.profiles p join public.departments d on d.id = _dept
        where p.id = auth.uid() and lower(trim(p.dept)) = lower(trim(d.name))
      );
$$;

create or replace function public.dm_dept_teachers(_dept uuid)
returns table (user_id uuid, name text, designation text, dept text)
language plpgsql stable security definer set search_path = public as $$
begin
  if not public.dm_can_read(_dept) then
    raise exception 'Not allowed';
  end if;
  return query
    select p.id, p.name, p.designation, p.dept
    from public.profiles p
    join public.user_roles r on r.user_id = p.id
    left join public.departments d on d.id = _dept
    where r.role in ('teacher', 'admin', 'administration', 'department_head')
      and (
        public.has_role(auth.uid(), 'admin')
        or lower(trim(p.dept)) = lower(trim(coalesce(d.name, '')))
        or exists (select 1 from public.department_heads h where h.user_id = p.id and h.department_id = _dept)
      )
    group by p.id, p.name, p.designation, p.dept
    order by p.name;
end $$;

-- ---------------------------------------------------------------- 5. SQC: Administration may READ reports of its departments
create or replace function public.administration_sees_sqc_class(_class uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select public.has_role(auth.uid(), 'administration') and (
    not exists (select 1 from public.administration_scope s where s.user_id = auth.uid())
    or exists (
      select 1 from public.administration_scope s
      join public.sqc_classes q on q.id = _class
      join public.setup_classes sc on sc.id = q.setup_class_id
      where s.user_id = auth.uid() and sc.department_id = s.department_id));
$$;
revoke all on function public.administration_sees_sqc_class(uuid) from public, anon;
grant execute on function public.administration_sees_sqc_class(uuid) to authenticated;

drop policy if exists sqc_classes_read on public.sqc_classes;
create policy sqc_classes_read on public.sqc_classes for select to authenticated using (
  public.has_role(auth.uid(), 'admin') or public.administration_sees_sqc_class(id) or public.sqc_is_member(id)
);
drop policy if exists sqc_reports_read on public.sqc_reports;
create policy sqc_reports_read on public.sqc_reports for select to authenticated using (
  public.has_role(auth.uid(), 'admin') or public.administration_sees_sqc_class(class_id)
  or public.sqc_is_rep(class_id) or teacher_id = auth.uid()
);

create or replace function public.sqc_class_subjects()
returns table (class_id uuid, teacher_id uuid, teacher_name text, subject text, code text)
language plpgsql stable security definer set search_path = public as $$
declare is_admin boolean := public.has_role(auth.uid(), 'admin');
begin
  if not (is_admin or public.has_role(auth.uid(), 'administration')
          or exists (select 1 from public.sqc_members m where m.user_id = auth.uid() and m.is_rep)) then
    raise exception 'Not allowed';
  end if;
  return query
    select q.id, x.teacher_id, x.teacher_name, x.subject, x.code
    from public.sqc_classes q
    cross join lateral public.sqc_class_teaching(q.id) x
    where is_admin or public.administration_sees_sqc_class(q.id)
       or exists (select 1 from public.sqc_members m where m.user_id = auth.uid() and m.class_id = q.id and m.is_rep);
end $$;

create or replace function public.sqc_teacher_list() returns table (teacher_id uuid, teacher_name text)
language plpgsql stable security definer set search_path = public as $$
declare is_admin boolean := public.has_role(auth.uid(), 'admin') or public.has_role(auth.uid(), 'administration');
begin
  if not (is_admin or exists (select 1 from public.sqc_members m where m.user_id = auth.uid() and m.is_rep)) then
    raise exception 'Not allowed';
  end if;
  return query
    select p.id, p.name from public.profiles p
    join public.user_roles r on r.user_id = p.id
    where r.role in ('teacher', 'admin', 'administration', 'department_head')
      and (is_admin or exists (
        select 1
        from public.sqc_members m
        join public.sqc_classes q on q.id = m.class_id
        join public.setup_classes sc on sc.id = q.setup_class_id
        join public.departments d on d.id = sc.department_id
        where m.user_id = auth.uid() and m.is_rep
          and (lower(trim(p.dept)) = lower(trim(d.name))
               or exists (select 1 from public.department_heads h where h.user_id = p.id and h.department_id = d.id)
               or exists (select 1 from public.sqc_class_teaching(q.id) tt where tt.teacher_id = p.id))))
    group by p.id, p.name
    order by p.name;
end $$;

-- ---------------------------------------------------------------- 6. teacher diary report (read-only, server-side filtered)
-- Teachers the caller may look at: Admin = all, Administration = chosen departments (or all), Department Head = own department(s).
create or replace function public.report_teachers()
returns table (teacher_id uuid, teacher_name text, designation text, dept text)
language plpgsql stable security definer set search_path = public as $$
begin
  if not (public.has_role(auth.uid(), 'admin') or public.has_role(auth.uid(), 'administration')
          or exists (select 1 from public.department_heads h where h.user_id = auth.uid())) then
    raise exception 'Not allowed';
  end if;
  return query
    select p.id, coalesce(nullif(trim(p.name), ''), 'Teacher'), coalesce(p.designation, ''), coalesce(p.dept, '')
    from public.profiles p
    where exists (select 1 from public.user_roles r where r.user_id = p.id
                  and r.role in ('teacher', 'admin', 'administration', 'department_head'))
      and public.can_view_teacher(p.id)
    order by 2;
end $$;

-- Diary entries (date range, optional list of teachers). Only the diary rows are returned - never the teacher's private notes.
create or replace function public.report_diary(_from text, _to text, _teachers uuid[] default null)
returns table (
  teacher_id uuid, teacher_name text, dept text, class_id text, class_name text, subject text, code text,
  entry_id text, entry_date text, lh numeric, topic text, methods text, total int, present int, not_held text, remarks text)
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
           coalesce(e->>'classId', ''),
           coalesce(cc.c->>'name', ''), coalesce(cc.c->>'subject', ''), coalesce(cc.c->>'code', ''),
           coalesce(e->>'id', ''),
           e->>'date',
           coalesce(nullif(e->>'lh', '')::numeric, 0),
           coalesce(e->>'topic', ''), coalesce(e->>'methods', ''),
           coalesce(nullif(e->>'total', '')::int, 0),
           case when nullif(e->>'present', '') is not null then (e->>'present')::int
                else coalesce(nullif(e->>'total', '')::int, 0)
                     - jsonb_array_length(case when jsonb_typeof(e->'absent') = 'array' then e->'absent' else '[]'::jsonb end)
           end,
           coalesce(e->>'notHeld', ''), coalesce(e->>'remarks', '')
    from public.teacher_data t
    join public.profiles p on p.id = t.teacher_id
    cross join lateral jsonb_array_elements(
      case when jsonb_typeof(t.content->'diary') = 'array' then t.content->'diary' else '[]'::jsonb end) e
    left join lateral (
      select x as c from jsonb_array_elements(
        case when jsonb_typeof(t.content->'classes') = 'array' then t.content->'classes' else '[]'::jsonb end) x
      where x->>'id' = e->>'classId' limit 1) cc on true
    where public.can_view_teacher(t.teacher_id)
      and (_teachers is null or t.teacher_id = any(_teachers))
      and (e->>'date') >= _from and (e->>'date') <= _to
    order by (e->>'date'), 2
    limit 20000;
end $$;

revoke all on function public.report_teachers(), public.report_diary(text, text, uuid[]) from public, anon;
grant execute on function public.report_teachers(), public.report_diary(text, text, uuid[]) to authenticated;

notify pgrst, 'reload schema';
