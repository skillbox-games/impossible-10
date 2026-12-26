-- TRAP TOWN 10 grants fix — run once in Supabase SQL Editor.
-- Root cause of stats 0/0: tables created in SQL Editor got RLS policies
-- but NO table privileges, so anon/authenticated requests failed with
-- 42501 "permission denied" (page_views insert + profiles fetch/upsert).
-- RLS policies still restrict every row; grants only allow the attempt.

grant insert on public.page_views to anon, authenticated;
grant select, insert, update, delete on public.profiles to authenticated;

-- Same latent issue on social/tournament tables (RLS still applies):
grant select, insert, update, delete on public.challenges to anon, authenticated;
grant select, insert, update, delete on public.groups to anon, authenticated;
grant select, insert, update, delete on public.group_members to anon, authenticated;
grant select, insert, update, delete on public.group_messages to anon, authenticated;
grant select, insert, update, delete on public.tournament_entries to anon, authenticated;

-- Registered = real auth accounts (a profile row is created on first
-- sign-in, but auth.users is the true registration count).
create or replace function public.get_game_stats()
returns table (registered_players bigint, total_visits bigint)
language sql security definer set search_path = public as $$
  select (select count(*) from auth.users),
         (select count(*) from public.page_views);
$$;
revoke all on function public.get_game_stats() from public, anon, authenticated;

-- Verify:  select * from public.get_game_stats();
