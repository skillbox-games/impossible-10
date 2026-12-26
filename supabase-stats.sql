-- TRAP TOWN 10 PRIVATE owner stats — run once in Supabase SQL Editor.
-- Nothing here is exposed in the game. Owner checks numbers in the
-- Supabase dashboard (SQL Editor) only.
create table if not exists public.page_views (
  id bigint generated always as identity primary key,
  created_at timestamptz not null default now()
);
alter table public.page_views enable row level security;
grant insert on public.page_views to anon, authenticated;
drop policy if exists "anyone can record a visit" on public.page_views;
create policy "anyone can record a visit" on public.page_views
  for insert to anon, authenticated with check (true);
-- No select policy: visitors/players can never read visit counts.

create or replace function public.get_game_stats()
returns table (registered_players bigint, total_visits bigint)
language sql security definer set search_path = public as $$
  select (select count(*) from auth.users),
         (select count(*) from public.page_views);
$$;
revoke all on function public.get_game_stats() from public, anon, authenticated;

-- Owner check (SQL Editor):  select * from public.get_game_stats();
