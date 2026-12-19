-- Run any time (independent of 52-56). Additive; safe to run more than once. Take a backup first.
-- Member details kept for every user: phone, qualification, joined date (BS, yyyy-mm-dd) and the person's own address.
-- (The existing "address" column stays as it was: the old campus address. The person's own address is a new column.)
alter table public.profiles add column if not exists phone text not null default '';
alter table public.profiles add column if not exists qualification text not null default '';
alter table public.profiles add column if not exists joined_on text not null default '';
alter table public.profiles add column if not exists home_address text not null default '';
notify pgrst, 'reload schema';
