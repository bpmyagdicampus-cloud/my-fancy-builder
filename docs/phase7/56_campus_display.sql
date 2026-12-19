-- Run AFTER 53_roles_step2_access.sql. Additive; safe to run more than once. Take a backup first.
-- Campus name, address, campus chief and each department's head are set ONCE (Admin -> Profile & Campus,
-- and the department's head) and shown everywhere automatically. No need to type them in every teacher's profile.

alter table public.campus_profile add column if not exists chief text not null default '';

-- What the signed-in person's screens and printouts should show: campus name/address/chief from the campus
-- profile, and the person's department (spelled as in Setup) with its head(s).
create or replace function public.my_campus_display() returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare cp record; me record; d record; heads text;
begin
  if auth.uid() is null then return null; end if;
  select cpf.name, cpf.address, cpf.chief into cp from public.campus_profile cpf where cpf.id = 1;
  select p.dept into me from public.profiles p where p.id = auth.uid();
  select dd.id, dd.name into d from public.departments dd
    where lower(trim(dd.name)) = lower(trim(coalesce(me.dept, ''))) limit 1;
  if d.id is not null then
    select string_agg(coalesce(nullif(trim(pp.name), ''), '—'), ', ' order by pp.name) into heads
    from public.department_heads h join public.profiles pp on pp.id = h.user_id
    where h.department_id = d.id;
  end if;
  return jsonb_build_object(
    'campus', coalesce(cp.name, ''), 'address', coalesce(cp.address, ''), 'chief', coalesce(cp.chief, ''),
    'dept', coalesce(d.name, ''), 'hod', coalesce(heads, ''));
end $$;
revoke all on function public.my_campus_display() from public, anon;
grant execute on function public.my_campus_display() to authenticated;

notify pgrst, 'reload schema';
