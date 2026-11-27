-- BATCH 12: PER-USER MENU ACCESS
-- Teachers see every menu except Department and SQC by default. The administrator sets, per user,
-- which Department/SQC views are allowed and whether saved entries may be edited or deleted.
-- Run once in the Supabase SQL editor (after 45_fix_campus_calendar_rls.sql, which defines has_role).

create table if not exists public.user_menu_access (
  user_id     uuid primary key references auth.users(id) on delete cascade,
  allowed     text[] not null default '{}',
  can_edit    boolean not null default true,
  updated_at  timestamptz not null default now()
);

alter table public.user_menu_access enable row level security;
grant select, insert, update, delete on public.user_menu_access to authenticated;

drop policy if exists access_read on public.user_menu_access;
create policy access_read on public.user_menu_access
  for select to authenticated
  using (user_id = auth.uid() or public.has_role(auth.uid(), 'admin'));

drop policy if exists access_admin_write on public.user_menu_access;
create policy access_admin_write on public.user_menu_access
  for all to authenticated
  using (public.has_role(auth.uid(), 'admin'))
  with check (public.has_role(auth.uid(), 'admin'));
