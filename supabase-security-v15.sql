-- v15 security hardening (run in Supabase SQL Editor)
-- Unique nickname (case-insensitive) to stop impersonation
create unique index if not exists profiles_nickname_lower_unique on public.profiles (lower(nickname));
-- Challenges: only creator can update/delete own; anyone signed-in can read open
-- (requires from_nick matching own profile nickname; full user_id binding is next step)
alter table public.challenges enable row level security;
drop policy if exists challenges_update on public.challenges;
create policy challenges_update on public.challenges for update to authenticated
  using (exists (select 1 from public.profiles p where p.user_id = auth.uid() and p.nickname = challenges.from_nick))
  with check (exists (select 1 from public.profiles p where p.user_id = auth.uid() and p.nickname = challenges.from_nick));
drop policy if exists challenges_delete on public.challenges;
create policy challenges_delete on public.challenges for delete to authenticated
  using (exists (select 1 from public.profiles p where p.user_id = auth.uid() and p.nickname = challenges.from_nick));
