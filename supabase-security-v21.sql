-- TRAP TOWN 10 v21 security: close enumeration + tournament forgery.
-- Run ONCE in Supabase SQL Editor (project smbdkoticbximbnwsgfj),
-- AFTER supabase-security-v16.sql. Safe to re-run.
-- The v21 client works before this runs (RPC fallbacks), but until it
-- runs: open friend challenges and group chat are listable by anyone
-- with the publishable key, and tournament scores can be forged by
-- direct API writes. Do NOT re-run supabase-grants-fix.sql or
-- supabase-security-v15.sql after this file (they re-open policies).

-- ============================================================
-- 1) Challenges: friend challenges are bearer links, not a public
--    list. Only the queue is public; creator/acceptor see their own.
--    Exact-code verification goes through a security-definer RPC.
-- ============================================================
create or replace function public.verify_challenge(p_code text)
returns table (code text, from_nick text, stake int, target int,
               status text, expires_at timestamptz)
language sql security definer set search_path = public as $$
  select c.code, c.from_nick, c.stake, c.target, c.status, c.expires_at
  from public.challenges c
  where c.code = trim(coalesce(p_code, ''))
  limit 1;
$$;
revoke all on function public.verify_challenge(text) from public;
grant execute on function public.verify_challenge(text) to anon, authenticated;

drop policy if exists challenges_select on public.challenges;
create policy challenges_select on public.challenges
  for select using (
    status = 'queue'
    or from_user_id = auth.uid()
    or accepted_by_user_id = auth.uid());

-- Challenge codes must be unguessable-format (VS-/Q- + 8 chars from the
-- makeCode alphabet); a creator-chosen guessable code is rejected.
create or replace function public.challenges_code_guard()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null then return new; end if;
  if new.code !~ '^(VS|Q)-[ABCDEFGHJKMNPQRSTUVWXYZ23456789]{8}$' then
    raise exception 'invalid challenge code format' using errcode = '23514';
  end if;
  return new;
end $$;
drop trigger if exists challenges_code_guard on public.challenges;
create trigger challenges_code_guard before insert on public.challenges
  for each row execute function public.challenges_code_guard();

-- ============================================================
-- 2) Groups / members / chat: members only. Exact-code lookup RPC
--    returns just enough to join (code/name/emoji), nothing listable.
-- ============================================================
create or replace function public.is_group_member(p_code text)
returns boolean language sql security definer set search_path = public as $$
  select exists (
    select 1 from public.group_members
    where group_code = p_code and user_id = auth.uid());
$$;
revoke all on function public.is_group_member(text) from public;
grant execute on function public.is_group_member(text) to authenticated;

create or replace function public.group_lookup(p_code text)
returns table (code text, name text, emoji text)
language sql security definer set search_path = public as $$
  select g.code, g.name, g.emoji
  from public.groups g
  where g.code = upper(trim(coalesce(p_code, '')))
  limit 1;
$$;
revoke all on function public.group_lookup(text) from public;
grant execute on function public.group_lookup(text) to authenticated;

drop policy if exists groups_select on public.groups;
create policy groups_select on public.groups
  for select to authenticated using (
    owner_user_id = auth.uid() or public.is_group_member(code));

drop policy if exists members_select on public.group_members;
create policy members_select on public.group_members
  for select to authenticated using (
    user_id = auth.uid() or public.is_group_member(group_code));

drop policy if exists messages_select on public.group_messages;
create policy messages_select on public.group_messages
  for select to authenticated using (public.is_group_member(group_code));

-- Sending requires membership (previously any registered player could
-- post into any group code); deleting your own messages is allowed
-- (account deletion).
drop policy if exists messages_insert on public.group_messages;
create policy messages_insert on public.group_messages
  for insert to authenticated
  with check (user_id = auth.uid() and public.is_group_member(group_code)
    and exists (select 1 from public.profiles p
      where p.user_id = auth.uid() and p.nickname = group_messages.nickname));
drop policy if exists messages_delete on public.group_messages;
create policy messages_delete on public.group_messages
  for delete to authenticated using (user_id = auth.uid());

revoke select on public.groups, public.group_members, public.group_messages from anon;
grant select on public.groups, public.group_members, public.group_messages to authenticated;

-- Group shape bounds (code format, name/emoji length, member numbers).
create or replace function public.groups_guard()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null then return new; end if;
  if tg_op = 'INSERT'
     and new.code !~ '^GRP-[ABCDEFGHJKMNPQRSTUVWXYZ23456789]{8}$' then
    raise exception 'invalid group code format' using errcode = '23514';
  end if;
  new.name := left(trim(coalesce(new.name, '')), 24);
  if char_length(new.name) < 2 then
    raise exception 'invalid group name' using errcode = '23514';
  end if;
  new.emoji := left(coalesce(new.emoji, '🏰'), 4);
  return new;
end $$;
drop trigger if exists groups_guard on public.groups;
create trigger groups_guard before insert or update on public.groups
  for each row execute function public.groups_guard();

create or replace function public.group_members_guard()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null then return new; end if;
  new.score := least(20000, greatest(0, coalesce(new.score, 0)));
  new.donated := least(1000000, greatest(0, coalesce(new.donated, 0)));
  return new;
end $$;
drop trigger if exists group_members_guard on public.group_members;
create trigger group_members_guard before insert or update on public.group_members
  for each row execute function public.group_members_guard();

-- Chat rows must belong to a real group (orphans block this: warning only).
do $$
begin
  alter table public.group_messages
    add constraint group_messages_group_fk
    foreign key (group_code) references public.groups(code) on delete cascade;
exception when others then
  raise warning 'group_messages FK NOT added (%). Delete orphan messages and re-run.', sqlerrm;
end $$;

-- ============================================================
-- 3) Tournament entries: no preset scores, first score per round
--    is immutable, scores bounded, current daily/weekly window only.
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
    -- Current window, ±1 day / ±1 week for client timezones.
    if new.tournament_key not in (
      'daily-' || to_char(current_date - 1, 'YYYY-MM-DD'),
      'daily-' || to_char(current_date, 'YYYY-MM-DD'),
      'daily-' || to_char(current_date + 1, 'YYYY-MM-DD'),
      'weekly-' || to_char(now() - interval '7 days', 'IYYY-"W"IW'),
      'weekly-' || to_char(now(), 'IYYY-"W"IW'),
      'weekly-' || to_char(now() + interval '7 days', 'IYYY-"W"IW')) then
      raise exception 'tournament is not in the current window' using errcode = '23514';
    end if;
    new.scores := '{}'::jsonb;      -- join empty, submit scores by update
    new.joined_at := now();
    return new;
  end if;
  -- UPDATE: identity immutable, only scores may change.
  if new.tournament_key is distinct from old.tournament_key
     or new.nickname is distinct from old.nickname
     or new.joined_at is distinct from old.joined_at
     or (old.user_id is not null and new.user_id is distinct from old.user_id) then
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
  -- A submitted round score can never change or disappear.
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
-- 4) Profiles guard v21: bidi/zero-width nickname spoofing, progress
--    must be a bounded object, overflow-safe invites_count.
--    (Replaces the v16 function; trigger already points at it.)
-- ============================================================
create or replace function public.profiles_guard()
returns trigger language plpgsql security definer set search_path = public as $$
declare auth_email text;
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
  if tg_op = 'UPDATE' and lower(new.nickname) <> lower(old.nickname) then
    raise exception 'nickname is locked to your account' using errcode = '42501';
  end if;
  select email into auth_email from auth.users where id = new.user_id;
  if auth_email is not null then new.email := lower(auth_email); end if;
  if jsonb_typeof(coalesce(new.progress, '{}'::jsonb)) <> 'object' then
    new.progress := '{}'::jsonb;
  end if;
  if pg_column_size(new.progress) > 65536 then
    raise exception 'progress too large' using errcode = '23514';
  end if;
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

-- ============================================================
-- 5) Referral claim: serialize per inviter (cap race), bound hash.
--    (Replaces the v16 function.)
-- ============================================================
create or replace function public.claim_referral(p_ref_nick text, p_device_hash text)
returns text language plpgsql security definer set search_path = public as $$
declare
  uid uuid := auth.uid();
  inviter uuid;
  inserted int;
begin
  if uid is null then return 'auth_required'; end if;
  if p_device_hash is null
     or char_length(p_device_hash) < 16
     or char_length(p_device_hash) > 128 then return 'already'; end if;
  select user_id into inviter from public.profiles
    where lower(nickname) = lower(trim(coalesce(p_ref_nick, '')));
  if inviter is null then return 'no_inviter'; end if;
  if inviter = uid then return 'self'; end if;
  -- Concurrent claims for the same inviter queue here, so the
  -- 10-total / 3-per-day caps below cannot be raced past.
  perform pg_advisory_xact_lock(hashtext(inviter::text));
  if exists (select 1 from public.referrals
             where invitee_user_id = uid or device_hash = p_device_hash) then
    return 'already';
  end if;
  if (select count(*) from public.referrals where inviter_user_id = inviter) >= 10 then
    return 'capped';
  end if;
  if (select count(*) from public.referrals
      where inviter_user_id = inviter and created_at >= date_trunc('day', now())) >= 3 then
    return 'daily_cap';
  end if;
  insert into public.referrals (inviter_user_id, invitee_user_id, device_hash)
  values (inviter, uid, p_device_hash)
  on conflict do nothing;
  get diagnostics inserted = row_count;
  if inserted = 0 then return 'already'; end if;
  update public.profiles
     set progress = jsonb_set(coalesce(progress, '{}'::jsonb), '{invites_count}',
       to_jsonb(least(10, greatest(0,
         case when coalesce(progress->>'invites_count', '') ~ '^-?[0-9]{1,9}$'
              then (progress->>'invites_count')::bigint else 0 end) + 1)))
   where user_id = inviter;
  return 'ok';
end $$;
revoke all on function public.claim_referral(text, text) from public, anon;
grant execute on function public.claim_referral(text, text) to authenticated;

-- ============================================================
-- 6) Visit counter: timestamp is server-set, never client-chosen.
--    (Anonymous insert stays by design; see SECURITY.md residual.)
-- ============================================================
-- NOTE: supabase-country.sql replaces this guard with a version that
-- also normalizes country_code + visitor_hash. If you re-run this
-- file afterwards, re-run supabase-country.sql too (the check
-- constraints still reject invalid values in the meantime, and the
-- game falls back gracefully).
create or replace function public.page_views_guard()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  new.created_at := now();
  return new;
end $$;
drop trigger if exists page_views_guard on public.page_views;
create trigger page_views_guard before insert on public.page_views
  for each row execute function public.page_views_guard();
create index if not exists page_views_created_at_idx
  on public.page_views (created_at);

-- Verify (SQL Editor):
--   select * from public.verify_challenge('VS-XXXXXXXX');
--   select * from public.group_lookup('GRP-XXXXXXXX');
--   select policyname, cmd from pg_policies
--     where tablename in ('challenges','groups','group_members','group_messages');
