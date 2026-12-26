-- TRAP TOWN 10 private country + unique-visitor aggregate — run once
-- in Supabase SQL Editor (safe to re-run).
-- Adds ONLY a two-letter country code and a SHA-256 hash of a random
-- on-device id to the owner-only visit counter. No IP address, raw
-- device id, nickname, email or any other visitor data is stored;
-- the browser asks ipwho.is for the country code (see Privacy
-- Policy) and the game inserts just { country_code, visitor_hash }.
-- unique_visitors = count(distinct visitor_hash): unique browser /
-- device ids, not people (clearing browser data mints a new id, and
-- visits counted before this migration have a NULL hash, so they
-- count toward total_visits but not toward unique_visitors).
-- Stats stay owner-only: no select policy on page_views, and the
-- stats functions are revoked from public/anon/authenticated
-- (SQL Editor / service role only). Until this is run, the game
-- falls back to a plainer visit insert, so counting never breaks.

alter table public.page_views
  add column if not exists country_code text;
alter table public.page_views
  add column if not exists visitor_hash text;

-- Only a plain ISO alpha-2 code (or NULL = unknown) can ever be stored.
alter table public.page_views
  drop constraint if exists page_views_country_code_check;
alter table public.page_views
  add constraint page_views_country_code_check
  check (country_code is null or country_code ~ '^[A-Z]{2}$');

-- Only a lowercase SHA-256 hex digest (or NULL = unknown) can ever
-- be stored — a raw device id or IP can never land in this column.
alter table public.page_views
  drop constraint if exists page_views_visitor_hash_check;
alter table public.page_views
  add constraint page_views_visitor_hash_check
  check (visitor_hash is null or visitor_hash ~ '^[0-9a-f]{64}$');

create index if not exists page_views_country_code_idx
  on public.page_views (country_code);
create index if not exists page_views_visitor_hash_idx
  on public.page_views (visitor_hash);
create index if not exists page_views_country_visitor_idx
  on public.page_views (country_code, visitor_hash);

-- Guard: timestamp is server-set (as before); the country code and
-- visitor hash are normalized server-side — wrong case is fixed,
-- anything malformed becomes NULL instead of rejecting the visit.
create or replace function public.page_views_guard()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  new.created_at := now();
  new.country_code := case
    when upper(btrim(coalesce(new.country_code, ''))) ~ '^[A-Z]{2}$'
      then upper(btrim(new.country_code))
    else null
  end;
  new.visitor_hash := case
    when lower(btrim(coalesce(new.visitor_hash, ''))) ~ '^[0-9a-f]{64}$'
      then lower(btrim(new.visitor_hash))
    else null
  end;
  return new;
end $$;
drop trigger if exists page_views_guard on public.page_views;
create trigger page_views_guard before insert on public.page_views
  for each row execute function public.page_views_guard();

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
