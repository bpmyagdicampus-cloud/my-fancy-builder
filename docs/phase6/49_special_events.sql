-- BATCH 11: TODAY'S SPECIAL EVENTS SHARED WITH CLASS REPRESENTATIVES
-- Teachers add a special event on Home; it is stored here so students (class representatives) can see it.
-- Everyone signed in can read; only the owner (or the administrator) can add or delete their own rows.
-- Run once in the Supabase SQL editor.

create table if not exists public.special_events (
  id          uuid primary key default gen_random_uuid(),
  owner_id    uuid not null default auth.uid() references auth.users(id) on delete cascade,
  event_date  text not null check (event_date ~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}$'),
  title       text not null check (length(trim(title)) > 0),
  created_at  timestamptz not null default now()
);

alter table public.special_events enable row level security;

grant select, insert, delete on public.special_events to authenticated;

drop policy if exists special_events_read on public.special_events;
create policy special_events_read on public.special_events
  for select to authenticated
  using (true);

drop policy if exists special_events_insert on public.special_events;
create policy special_events_insert on public.special_events
  for insert to authenticated
  with check (owner_id = auth.uid());

drop policy if exists special_events_delete on public.special_events;
create policy special_events_delete on public.special_events
  for delete to authenticated
  using (owner_id = auth.uid() or public.has_role(auth.uid(), 'admin'));
