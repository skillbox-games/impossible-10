-- TRAP TOWN 10 PRIVATE owner stats — run once in Supabase SQL Editor.
-- Nothing here is exposed in the game. Owner checks numbers in the
-- Supabase dashboard (SQL Editor) only.
create table if not exists public.page_views (
  id bigint generated always as identity primary key,
  created_at timestamptz not null default now(),
  -- Two-letter country code only (null = unknown). Never an IP address.
  country_code text check (country_code is null or country_code ~ '^[A-Z]{2}$'),
  -- SHA-256 hash of a random on-device id only (null = unknown), for
  -- unique-visitor counting. Never the raw id, never an IP address.
  visitor_hash text check (visitor_hash is null or visitor_hash ~ '^[0-9a-f]{64}$')
);
-- Existing installs: see supabase-country.sql (adds the columns, the
-- constraints, the normalizing guard trigger and the breakdown).
alter table public.page_views enable row level security;
grant insert on public.page_views to anon, authenticated;
drop policy if exists "anyone can record a visit" on public.page_views;
create policy "anyone can record a visit" on public.page_views
  for insert to anon, authenticated with check (true);
-- No select policy: visitors/players can never read visit counts.

-- Registered = real auth accounts (auth.users is the true count).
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

-- Owner check (SQL Editor):
--   select * from public.get_game_stats();
--   select * from public.get_country_stats();
