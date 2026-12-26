-- Run in Supabase SQL editor AFTER creating free project (browser signup).
-- Auth: enable Email OTP (6-digit) in Authentication settings. No passwords.
create table public.profiles (
  user_id uuid primary key references auth.users(id) on delete cascade,
  email text not null, nickname text not null,
  marketing_opt_in boolean not null default false,
  progress jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);
alter table public.profiles enable row level security;
grant select, insert, update, delete on public.profiles to authenticated;
create policy "own profile read" on public.profiles for select using (auth.uid()=user_id);
create policy "own profile insert" on public.profiles for insert with check (auth.uid()=user_id);
create policy "own profile update" on public.profiles for update using (auth.uid()=user_id) with check (auth.uid()=user_id);
create policy "own profile delete" on public.profiles for delete using (auth.uid()=user_id);
-- Account deletion: delete from profiles + auth admin deleteUser (edge function / dashboard).
