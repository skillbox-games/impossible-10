-- IMPOSSIBLE 10 tournaments (v6): knockout brackets vs real players.
-- Run once in Supabase SQL Editor (project smbdkoticbximbnwsgfj).
-- Until then the game uses a local bracket with labeled BOT opponents.
-- Coins/gems/trophies are in-game only. No real money, ever.
create table if not exists public.tournament_entries (
  tournament_key text not null,
  nickname text not null,
  scores jsonb not null default '{}'::jsonb,
  joined_at timestamptz not null default now(),
  primary key (tournament_key, nickname)
);
create index if not exists tournament_entries_key_idx
  on public.tournament_entries (tournament_key, joined_at);
alter table public.tournament_entries enable row level security;
drop policy if exists "read tournament entries" on public.tournament_entries;
drop policy if exists "join tournament" on public.tournament_entries;
drop policy if exists "submit tournament score" on public.tournament_entries;
create policy "read tournament entries" on public.tournament_entries
  for select using (true);
create policy "join tournament" on public.tournament_entries
  for insert with check (auth.role() = 'authenticated');
create policy "submit tournament score" on public.tournament_entries
  for update using (auth.role() = 'authenticated');
-- 1v1 matchmaking queue reuses public.challenges (status='queue'),
-- created by supabase-social.sql. Nothing extra needed for the queue.

-- v6.1 hardening (re-run safe): bind rows to the owner's profile nickname,
-- bound stakes/scores at the database level.
alter table public.challenges drop constraint if exists challenges_stake_bounds;
alter table public.challenges add constraint challenges_stake_bounds
  check (stake between 0 and 500 and target between 0 and 20000);
drop policy if exists "join tournament" on public.tournament_entries;
create policy "join tournament" on public.tournament_entries
  for insert with check (
    auth.role() = 'authenticated' and exists (
      select 1 from public.profiles p
      where p.user_id = auth.uid() and p.nickname = tournament_entries.nickname));
drop policy if exists "submit tournament score" on public.tournament_entries;
create policy "submit tournament score" on public.tournament_entries
  for update using (
    auth.role() = 'authenticated' and exists (
      select 1 from public.profiles p
      where p.user_id = auth.uid() and p.nickname = tournament_entries.nickname));
drop policy if exists "leave tournament" on public.tournament_entries;
create policy "leave tournament" on public.tournament_entries
  for delete using (
    auth.role() = 'authenticated' and exists (
      select 1 from public.profiles p
      where p.user_id = auth.uid() and p.nickname = tournament_entries.nickname)
    and scores = '{}'::jsonb);
