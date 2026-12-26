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
-- Existing installs may predate the columns; add before the
-- functions below reference them.
alter table public.page_views
  add column if not exists country_code text;
alter table public.page_views
  add column if not exists visitor_hash text;

-- Owner stats: registered accounts, total visits, unique visitors
-- and the countries breakdown as a JSON array, most visits first:
-- [{"country_code":"IL","visits":12,"unique_visitors":9}, ...]
-- (country_code null = unknown / counted before this migration).
-- Return type changed vs earlier versions (the registered count
-- column was renamed, unique_visitors added), so drop first.
drop function if exists public.get_game_stats();
create function public.get_game_stats()
returns table (registered bigint, total_visits bigint,
               unique_visitors bigint, countries jsonb)
language sql security definer set search_path = public as $$
  select (select count(*) from auth.users),
         (select count(*) from public.page_views),
         (select count(distinct visitor_hash) from public.page_views),
         coalesce((
           select jsonb_agg(
                    jsonb_build_object('country_code', c.country_code,
                                       'visits', c.visits,
                                       'unique_visitors', c.unique_visitors)
                    order by c.visits desc, c.country_code nulls last)
           from (select country_code, count(*) as visits,
                        count(distinct visitor_hash) as unique_visitors
                   from public.page_views
                  group by country_code) c
         ), '[]'::jsonb);
$$;
revoke all on function public.get_game_stats() from public, anon, authenticated;

-- Same breakdown as plain rows, for quick owner checks.
-- Return type changed (unique_visitors added), so drop first.
drop function if exists public.get_country_stats();
create function public.get_country_stats()
returns table (country_code text, visits bigint, unique_visitors bigint)
language sql security definer set search_path = public as $$
  select country_code, count(*) as visits,
         count(distinct visitor_hash) as unique_visitors
    from public.page_views
   group by country_code
   order by visits desc, country_code nulls last;
$$;
revoke all on function public.get_country_stats() from public, anon, authenticated;

-- Verify:
--   select * from public.get_game_stats();
--   select * from public.get_country_stats();
