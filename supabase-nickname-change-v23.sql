-- TRAP TOWN 10 v23.1 nickname change: first change free, then 5 gems.
-- Run ONCE in Supabase SQL Editor (project smbdkoticbximbnwsgfj), AFTER
-- supabase-security-v21.sql. Safe to re-run.
-- Until this runs, the v23.1 client still renames GUESTS locally, but a
-- registered rename fails closed with "not enabled on the server yet"
-- (the v16/v21 trigger locks nicknames) and no gems are taken.
-- Do NOT re-run supabase-security-v15.sql / v16.sql after this file:
-- they restore the nickname lock this file replaces.

-- ============================================================
-- 1) One registered owner per nickname, case-insensitive.
--    (Same index as v15/v16; warning only if duplicates exist.)
-- ============================================================
do $$
begin
  create unique index if not exists profiles_nickname_lower_unique
    on public.profiles (lower(nickname));
exception when others then
  raise warning 'profiles_nickname_lower_unique NOT created (%). Resolve duplicate nicknames and re-run.', sqlerrm;
end $$;

-- ============================================================
-- 2) Profiles guard v23.1: same as v21, except a nickname CHANGE is
--    allowed when the progress JSON proves the price was paid:
--    nickname_changes increments by exactly 1, and gems drop by the
--    cost (0 for the first change, 5 after that) or more, never
--    below 0. nickname_changes can never decrease (an old client
--    syncing progress without the field cannot refund the free
--    change; the count is clamped up instead of rejecting the sync).
-- ============================================================
create or replace function public.profiles_guard()
returns trigger language plpgsql security definer set search_path = public as $$
declare
  auth_email text;
  old_changes bigint := 0;
  new_changes bigint := 0;
  old_gems numeric := 0;
  new_gems numeric := 0;
  change_cost int := 0;
begin
  new.nickname := trim(new.nickname);
  if char_length(new.nickname) < 2 or char_length(new.nickname) > 16
     or new.nickname ~ '[<>\"''`\\]'
     or new.nickname ~ '[[:cntrl:]]'
     or new.nickname ~ ('[' || chr(8203) || '-' || chr(8207)
       || chr(8234) || '-' || chr(8238)
       || chr(8294) || '-' || chr(8297) || chr(65279) || ']') then
    raise exception 'invalid nickname' using errcode = '23514';
  end if;
  if jsonb_typeof(coalesce(new.progress, '{}'::jsonb)) <> 'object' then
    new.progress := '{}'::jsonb;
  end if;
  if pg_column_size(new.progress) > 65536 then
    raise exception 'progress too large' using errcode = '23514';
  end if;
  if tg_op = 'UPDATE' then
    if coalesce(old.progress->>'nickname_changes', '') ~ '^[0-9]{1,9}$' then
      old_changes := (old.progress->>'nickname_changes')::bigint;
    end if;
    if coalesce(new.progress->>'nickname_changes', '') ~ '^[0-9]{1,9}$' then
      new_changes := (new.progress->>'nickname_changes')::bigint;
    end if;
    if new.nickname <> old.nickname then
      -- A rename (case-only counts too): count +1 and gems paid.
      if new_changes <> old_changes + 1 then
        raise exception 'nickname change count mismatch' using errcode = '23514';
      end if;
      change_cost := case when old_changes >= 1 then 5 else 0 end;
      if coalesce(old.progress->>'gems', '') ~ '^-?[0-9]{1,9}(\.[0-9]{1,4})?$' then
        old_gems := floor((old.progress->>'gems')::numeric);
      end if;
      if coalesce(new.progress->>'gems', '') ~ '^-?[0-9]{1,9}(\.[0-9]{1,4})?$' then
        new_gems := floor((new.progress->>'gems')::numeric);
      end if;
      if new_gems < 0 or new_gems > old_gems - change_cost then
        raise exception 'nickname change cost not paid' using errcode = '23514';
      end if;
    elsif new_changes < old_changes then
      -- No rename: the change count is monotonic.
      new.progress := jsonb_set(new.progress, '{nickname_changes}',
        to_jsonb(old_changes));
    end if;
  end if;
  select email into auth_email from auth.users where id = new.user_id;
  if auth_email is not null then new.email := lower(auth_email); end if;
  new.progress := new.progress || jsonb_build_object(
    'nickname', new.nickname, 'user_id', new.user_id::text,
    'email', new.email, 'registered', true);
  if coalesce(new.progress->>'invites_count', '') ~ '^-?[0-9]{1,9}$' then
    new.progress := jsonb_set(new.progress, '{invites_count}',
      to_jsonb(least(10, greatest(0, (new.progress->>'invites_count')::bigint))));
  end if;
  new.updated_at := now();
  return new;
end $$;
drop trigger if exists profiles_guard on public.profiles;
create trigger profiles_guard before insert or update on public.profiles
  for each row execute function public.profiles_guard();

-- ============================================================
-- 3) Uniqueness probe used by the client before a rename (same RPC
--    as v16: true when another registered player owns the name).
-- ============================================================
create or replace function public.nickname_taken(p_nick text)
returns boolean language sql security definer set search_path = public as $$
  select exists (
    select 1 from public.profiles
    where lower(nickname) = lower(trim(coalesce(p_nick, '')))
      and (auth.uid() is null or user_id <> auth.uid())
  );
$$;
revoke all on function public.nickname_taken(text) from public;
grant execute on function public.nickname_taken(text) to anon, authenticated;

-- ============================================================
-- 4) Tournament entries guard: v21 rules, plus a nickname-only
--    update is allowed when the new name is the player's current
--    profile nickname (the rename cascade below) and nothing else
--    about the entry changes.
-- ============================================================
create or replace function public.tournament_entries_guard()
returns trigger language plpgsql security definer set search_path = public as $$
declare
  k text;
  v jsonb;
begin
  if auth.uid() is null then return new; end if;
  if tg_op = 'INSERT' then
    if new.tournament_key !~ '^(daily-[0-9]{4}-[0-9]{2}-[0-9]{2}|weekly-[0-9]{4}-W[0-9]{2})$' then
      raise exception 'invalid tournament key' using errcode = '23514';
    end if;
    if new.tournament_key not in (
      'daily-' || to_char(current_date - 1, 'YYYY-MM-DD'),
      'daily-' || to_char(current_date, 'YYYY-MM-DD'),
      'daily-' || to_char(current_date + 1, 'YYYY-MM-DD'),
      'weekly-' || to_char(now() - interval '7 days', 'IYYY-"W"IW'),
      'weekly-' || to_char(now(), 'IYYY-"W"IW'),
      'weekly-' || to_char(now() + interval '7 days', 'IYYY-"W"IW')) then
      raise exception 'tournament is not in the current window' using errcode = '23514';
    end if;
    new.scores := '{}'::jsonb;
    new.joined_at := now();
    return new;
  end if;
  if new.tournament_key is distinct from old.tournament_key
     or new.joined_at is distinct from old.joined_at
     or (old.user_id is not null and new.user_id is distinct from old.user_id) then
    raise exception 'tournament entry identity is immutable' using errcode = '42501';
  end if;
  if new.nickname is distinct from old.nickname
     and not exists (select 1 from public.profiles p
                     where p.user_id = old.user_id
                       and p.nickname = new.nickname) then
    raise exception 'tournament entry identity is immutable' using errcode = '42501';
  end if;
  if jsonb_typeof(coalesce(new.scores, '{}'::jsonb)) <> 'object' then
    raise exception 'scores must be an object' using errcode = '23514';
  end if;
  for k, v in select * from jsonb_each(coalesce(new.scores, '{}'::jsonb)) loop
    if k not in ('qf', 'sf', 'f')
       or jsonb_typeof(v) <> 'number'
       or (v::text)::numeric <> floor((v::text)::numeric)
       or (v::text)::numeric < 0 or (v::text)::numeric > 20000 then
      raise exception 'invalid round score' using errcode = '23514';
    end if;
  end loop;
  for k in select jsonb_object_keys(coalesce(old.scores, '{}'::jsonb)) loop
    if new.scores -> k is distinct from old.scores -> k then
      raise exception 'first submitted score per round counts' using errcode = '42501';
    end if;
  end loop;
  return new;
end $$;
drop trigger if exists tournament_entries_guard on public.tournament_entries;
create trigger tournament_entries_guard before insert or update
  on public.tournament_entries
  for each row execute function public.tournament_entries_guard();

-- ============================================================
-- 5) Rename cascade: group roster/owner and tournament entries
--    follow the new nickname. Best-effort per table — a stale
--    copycat row colliding on a primary key must never block the
--    rename itself. Group chat history keeps the old name.
-- ============================================================
create or replace function public.profiles_nickname_cascade()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if new.nickname = old.nickname then return new; end if;
  begin
    update public.group_members set nickname = new.nickname
     where user_id = new.user_id;
  exception when others then null;
  end;
  begin
    update public.groups set owner = new.nickname
     where owner_user_id = new.user_id;
  exception when others then null;
  end;
  begin
    update public.tournament_entries set nickname = new.nickname
     where user_id = new.user_id;
  exception when others then null;
  end;
  return new;
end $$;
drop trigger if exists profiles_nickname_cascade on public.profiles;
create trigger profiles_nickname_cascade after update of nickname
  on public.profiles
  for each row execute function public.profiles_nickname_cascade();

-- Verify (SQL Editor):
--   select public.nickname_taken('some-nick');
--   select indexname from pg_indexes
--     where tablename = 'profiles' and indexname like '%nickname%';
