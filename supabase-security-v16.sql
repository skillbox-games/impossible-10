-- TRAP TOWN 10 v16 security: nickname binding, single-use challenges,
-- referral anti-farm. Run ONCE in Supabase SQL Editor (project
-- smbdkoticbximbnwsgfj), ideally BEFORE/with deploying the v16 client:
-- until this runs, friend-challenge accept fails closed (stake refunded).
-- Safe to re-run. Supersedes supabase-security-v15.sql (its challenges
-- update policy only let the creator update, which blocked acceptors).

-- ============================================================
-- 1) Nickname impersonation: nickname is bound to the auth user
-- ============================================================
-- One registered owner per nickname, case-insensitive. If duplicates
-- already exist this raises a WARNING (rest of script still runs);
-- find them with:
--   select lower(nickname), count(*) from public.profiles
--   group by 1 having count(*) > 1;
-- rename/delete the impostor rows, then re-run this file.
do $$
begin
  create unique index if not exists profiles_nickname_lower_unique
    on public.profiles (lower(nickname));
exception when others then
  raise warning 'profiles_nickname_lower_unique NOT created (%). Resolve duplicate nicknames and re-run.', sqlerrm;
end $$;

-- Guard trigger: nickname format, nickname locked after registration
-- (case-only change allowed), email forced to the auth email, and the
-- progress JSON can never claim a different nickname/user than the row.
create or replace function public.profiles_guard()
returns trigger language plpgsql security definer set search_path = public as $$
declare auth_email text;
begin
  new.nickname := trim(new.nickname);
  if char_length(new.nickname) < 2 or char_length(new.nickname) > 16
     or new.nickname ~ '[<>"''`\\]' then
    raise exception 'invalid nickname' using errcode = '23514';
  end if;
  if tg_op = 'UPDATE' and lower(new.nickname) <> lower(old.nickname) then
    raise exception 'nickname is locked to your account' using errcode = '42501';
  end if;
  select email into auth_email from auth.users where id = new.user_id;
  if auth_email is not null then new.email := lower(auth_email); end if;
  new.progress := coalesce(new.progress, '{}'::jsonb) || jsonb_build_object(
    'nickname', new.nickname, 'user_id', new.user_id::text,
    'email', new.email, 'registered', true);
  if coalesce(new.progress->>'invites_count', '') ~ '^-?[0-9]+$' then
    new.progress := jsonb_set(new.progress, '{invites_count}',
      to_jsonb(least(10, greatest(0, (new.progress->>'invites_count')::int))));
  end if;
  new.updated_at := now();
  return new;
end $$;
drop trigger if exists profiles_guard on public.profiles;
create trigger profiles_guard before insert or update on public.profiles
  for each row execute function public.profiles_guard();

-- Is this nickname owned by a registered player other than me?
-- (Guest clients use this to refuse playing under a registered name,
-- and to check an inviter is a real registered player.)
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

-- Which of these nicknames are registered? Drives the ✓ badge so a guest
-- copycat name is visibly unverified. Nicknames are public in-game.
create or replace function public.verified_nicknames(p_nicks text[])
returns setof text language sql security definer set search_path = public as $$
  select nickname from public.profiles
  where lower(nickname) in (
    select lower(trim(x)) from unnest(coalesce(p_nicks, '{}'::text[])) as x limit 100
  );
$$;
revoke all on function public.verified_nicknames(text[]) from public;
grant execute on function public.verified_nicknames(text[]) to anon, authenticated;

-- ============================================================
-- 2) Challenge replay: single-use state machine, account-bound
--    open -> claimed -> played   (friend challenge)
--    queue -> matched -> played  (1v1 queue)
--    open/queue -> cancelled (creator) / expired (after 7 days)
--    played/cancelled/expired are terminal. Stake/target/creator
--    are immutable. Nobody can accept their own challenge.
-- ============================================================
alter table public.challenges add column if not exists from_user_id uuid;
alter table public.challenges add column if not exists accepted_by_nick text;
alter table public.challenges add column if not exists accepted_by_user_id uuid;
alter table public.challenges add column if not exists result_score int;
alter table public.challenges add column if not exists played_at timestamptz;
alter table public.challenges add column if not exists expires_at timestamptz;
alter table public.challenges alter column from_user_id set default auth.uid();
alter table public.challenges alter column expires_at set default (now() + interval '7 days');
update public.challenges c set from_user_id = p.user_id
  from public.profiles p
  where c.from_user_id is null and lower(p.nickname) = lower(c.from_nick);
update public.challenges set expires_at = created_at + interval '7 days'
  where expires_at is null;
update public.challenges set accepted_by_nick = winner
  where status = 'matched' and accepted_by_nick is null and winner is not null;

create or replace function public.challenges_guard()
returns trigger language plpgsql security definer set search_path = public as $$
declare my_nick text;
begin
  if auth.uid() is null then return new; end if; -- SQL editor / service role
  select nickname into my_nick from public.profiles where user_id = auth.uid();
  if tg_op = 'INSERT' then
    if my_nick is null or new.from_nick is distinct from my_nick
       or new.from_user_id is distinct from auth.uid() then
      raise exception 'challenge must be created under your own registered nickname'
        using errcode = '42501';
    end if;
    new.status := coalesce(new.status, 'open');
    if new.status not in ('open', 'queue') then
      raise exception 'new challenge must start open/queue' using errcode = '23514';
    end if;
    if new.stake is null or new.stake < 0 or new.stake > 500
       or new.target is null or new.target < 0 or new.target > 20000 then
      raise exception 'stake/target out of bounds' using errcode = '23514';
    end if;
    new.accepted_by_nick := null; new.accepted_by_user_id := null;
    new.winner := null; new.result_score := null; new.played_at := null;
    if new.expires_at is null or new.expires_at > now() + interval '7 days' then
      new.expires_at := now() + interval '7 days';
    end if;
    return new;
  end if;
  -- UPDATE: identity fields immutable
  if new.code is distinct from old.code
     or new.from_nick is distinct from old.from_nick
     or new.from_user_id is distinct from old.from_user_id
     or new.stake is distinct from old.stake
     or new.target is distinct from old.target
     or new.created_at is distinct from old.created_at then
    raise exception 'challenge identity is immutable' using errcode = '42501';
  end if;
  if old.status in ('played', 'cancelled', 'expired') then
    raise exception 'challenge already finished' using errcode = '42501';
  end if;
  if (old.status = 'open' and new.status = 'claimed')
     or (old.status = 'queue' and new.status = 'matched') then
    -- Accept: bound to the acceptor's account, never the creator, not expired.
    if auth.uid() = old.from_user_id then
      raise exception 'cannot accept your own challenge' using errcode = '42501';
    end if;
    if old.expires_at is not null and old.expires_at <= now() then
      raise exception 'challenge expired' using errcode = '42501';
    end if;
    if my_nick is null or new.accepted_by_nick is distinct from my_nick
       or new.accepted_by_user_id is distinct from auth.uid() then
      raise exception 'acceptor must be your own registered nickname' using errcode = '42501';
    end if;
    new.winner := null; new.result_score := null; new.played_at := null;
    new.expires_at := old.expires_at;
    return new;
  end if;
  if old.status in ('claimed', 'matched') and new.status = 'played' then
    -- Settle exactly once, only by the acceptor who claimed it.
    if auth.uid() is distinct from old.accepted_by_user_id
       or new.accepted_by_nick is distinct from old.accepted_by_nick
       or new.accepted_by_user_id is distinct from old.accepted_by_user_id then
      raise exception 'only the acceptor can settle this challenge' using errcode = '42501';
    end if;
    if new.result_score is null or new.result_score < 0 or new.result_score > 20000
       or new.winner is null or new.winner not in (old.from_nick, old.accepted_by_nick) then
      raise exception 'invalid challenge result' using errcode = '23514';
    end if;
    new.played_at := now(); new.expires_at := old.expires_at;
    return new;
  end if;
  if old.status in ('open', 'queue') and new.status = 'cancelled' then
    if auth.uid() is distinct from old.from_user_id then
      raise exception 'only the creator can cancel' using errcode = '42501';
    end if;
    return new;
  end if;
  if old.status in ('open', 'queue') and new.status = 'expired'
     and old.expires_at is not null and old.expires_at <= now() then
    return new;
  end if;
  raise exception 'invalid challenge transition % -> %', old.status, new.status
    using errcode = '42501';
end $$;
drop trigger if exists challenges_guard on public.challenges;
create trigger challenges_guard before insert or update on public.challenges
  for each row execute function public.challenges_guard();

alter table public.challenges enable row level security;
drop policy if exists "read challenges" on public.challenges;
drop policy if exists "write challenges" on public.challenges;
drop policy if exists "update challenges" on public.challenges;
drop policy if exists challenges_update on public.challenges;
drop policy if exists challenges_delete on public.challenges;
drop policy if exists challenges_select on public.challenges;
drop policy if exists challenges_insert on public.challenges;
drop policy if exists challenges_update_v16 on public.challenges;
drop policy if exists challenges_delete_v16 on public.challenges;
create policy challenges_select on public.challenges
  for select using (true);
create policy challenges_insert on public.challenges
  for insert to authenticated with check (
    from_user_id = auth.uid() and exists (
      select 1 from public.profiles p
      where p.user_id = auth.uid() and p.nickname = challenges.from_nick));
-- The guard trigger enforces exactly which transition each actor may make.
create policy challenges_update_v16 on public.challenges
  for update to authenticated
  using (from_user_id = auth.uid() or accepted_by_user_id = auth.uid()
         or status in ('open', 'queue'))
  with check (true);
create policy challenges_delete_v16 on public.challenges
  for delete to authenticated
  using (from_user_id = auth.uid() and status in ('open', 'queue'));
revoke insert, update, delete on public.challenges from anon;
grant select on public.challenges to anon, authenticated;
grant insert, update, delete on public.challenges to authenticated;

-- ============================================================
-- 3) Bind groups / members / chat / tournament rows to accounts
-- ============================================================
alter table public.groups add column if not exists owner_user_id uuid default auth.uid();
alter table public.group_members add column if not exists user_id uuid default auth.uid();
alter table public.group_messages add column if not exists user_id uuid default auth.uid();
alter table public.tournament_entries add column if not exists user_id uuid default auth.uid();
update public.groups g set owner_user_id = p.user_id from public.profiles p
  where g.owner_user_id is null and lower(p.nickname) = lower(g.owner);
update public.group_members m set user_id = p.user_id from public.profiles p
  where m.user_id is null and lower(p.nickname) = lower(m.nickname);
update public.group_messages m set user_id = p.user_id from public.profiles p
  where m.user_id is null and lower(p.nickname) = lower(m.nickname);
update public.tournament_entries e set user_id = p.user_id from public.profiles p
  where e.user_id is null and lower(p.nickname) = lower(e.nickname);

alter table public.groups enable row level security;
drop policy if exists "read groups" on public.groups;
drop policy if exists "write groups" on public.groups;
drop policy if exists groups_select on public.groups;
drop policy if exists groups_insert on public.groups;
drop policy if exists groups_update on public.groups;
drop policy if exists groups_delete on public.groups;
create policy groups_select on public.groups for select using (true);
create policy groups_insert on public.groups for insert to authenticated
  with check (owner_user_id = auth.uid() and exists (
    select 1 from public.profiles p where p.user_id = auth.uid() and p.nickname = groups.owner));
create policy groups_update on public.groups for update to authenticated
  using (owner_user_id = auth.uid()) with check (owner_user_id = auth.uid());
create policy groups_delete on public.groups for delete to authenticated
  using (owner_user_id = auth.uid());

alter table public.group_members enable row level security;
drop policy if exists "read members" on public.group_members;
drop policy if exists "write members" on public.group_members;
drop policy if exists "update members" on public.group_members;
drop policy if exists members_select on public.group_members;
drop policy if exists members_insert on public.group_members;
drop policy if exists members_update on public.group_members;
drop policy if exists members_delete on public.group_members;
create policy members_select on public.group_members for select using (true);
create policy members_insert on public.group_members for insert to authenticated
  with check (user_id = auth.uid() and exists (
    select 1 from public.profiles p where p.user_id = auth.uid() and p.nickname = group_members.nickname));
create policy members_update on public.group_members for update to authenticated
  using (user_id = auth.uid())
  with check (user_id = auth.uid() and exists (
    select 1 from public.profiles p where p.user_id = auth.uid() and p.nickname = group_members.nickname));
create policy members_delete on public.group_members for delete to authenticated
  using (user_id = auth.uid());

alter table public.group_messages enable row level security;
drop policy if exists "read group messages" on public.group_messages;
drop policy if exists "send group message" on public.group_messages;
drop policy if exists messages_select on public.group_messages;
drop policy if exists messages_insert on public.group_messages;
create policy messages_select on public.group_messages for select using (true);
create policy messages_insert on public.group_messages for insert to authenticated
  with check (user_id = auth.uid() and exists (
    select 1 from public.profiles p where p.user_id = auth.uid() and p.nickname = group_messages.nickname));

alter table public.tournament_entries enable row level security;
drop policy if exists "read tournament entries" on public.tournament_entries;
drop policy if exists "join tournament" on public.tournament_entries;
drop policy if exists "submit tournament score" on public.tournament_entries;
drop policy if exists "leave tournament" on public.tournament_entries;
drop policy if exists tourney_select on public.tournament_entries;
drop policy if exists tourney_insert on public.tournament_entries;
drop policy if exists tourney_update on public.tournament_entries;
drop policy if exists tourney_delete on public.tournament_entries;
create policy tourney_select on public.tournament_entries for select using (true);
create policy tourney_insert on public.tournament_entries for insert to authenticated
  with check (user_id = auth.uid() and exists (
    select 1 from public.profiles p where p.user_id = auth.uid() and p.nickname = tournament_entries.nickname));
create policy tourney_update on public.tournament_entries for update to authenticated
  using (user_id = auth.uid() or (user_id is null and exists (
    select 1 from public.profiles p where p.user_id = auth.uid() and p.nickname = tournament_entries.nickname)))
  with check ((user_id is null or user_id = auth.uid()) and exists (
    select 1 from public.profiles p where p.user_id = auth.uid() and p.nickname = tournament_entries.nickname));
create policy tourney_delete on public.tournament_entries for delete to authenticated
  using (scores = '{}'::jsonb and (user_id = auth.uid() or (user_id is null and exists (
    select 1 from public.profiles p where p.user_id = auth.uid() and p.nickname = tournament_entries.nickname))));

revoke insert, update, delete on public.groups from anon;
revoke insert, update, delete on public.group_members from anon;
revoke insert, update, delete on public.group_messages from anon;
revoke insert, update, delete on public.tournament_entries from anon;
grant select on public.groups, public.group_members, public.group_messages,
  public.tournament_entries to anon, authenticated;
grant insert, update, delete on public.groups, public.group_members,
  public.group_messages, public.tournament_entries to authenticated;

-- ============================================================
-- 4) Invite farm: server-side referral claim, hard caps
--    - invitee must be registered (auth.uid())
--    - inviter must be a registered player, never yourself
--    - ONE credited referral per invitee account, ever
--    - ONE credited referral per device hash, ever
--    - max 10 credited invites per inviter, max 3 per day
-- ============================================================
create table if not exists public.referrals (
  id bigint generated always as identity primary key,
  inviter_user_id uuid not null references auth.users(id) on delete cascade,
  invitee_user_id uuid not null unique references auth.users(id) on delete cascade,
  device_hash text not null unique check (char_length(device_hash) between 16 and 128),
  created_at timestamptz not null default now(),
  check (inviter_user_id <> invitee_user_id)
);
alter table public.referrals enable row level security;
revoke all on public.referrals from anon, authenticated;
-- No policies: only the security-definer RPCs below can touch this table.

create or replace function public.claim_referral(p_ref_nick text, p_device_hash text)
returns text language plpgsql security definer set search_path = public as $$
declare
  uid uuid := auth.uid();
  inviter uuid;
  inserted int;
begin
  if uid is null then return 'auth_required'; end if;
  if p_device_hash is null or char_length(p_device_hash) < 16 then return 'already'; end if;
  select user_id into inviter from public.profiles
    where lower(nickname) = lower(trim(coalesce(p_ref_nick, '')));
  if inviter is null then return 'no_inviter'; end if;
  if inviter = uid then return 'self'; end if;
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
  -- Credit the inviter's invite count (capped at 10; tiers pay out client-side).
  update public.profiles
     set progress = jsonb_set(coalesce(progress, '{}'::jsonb), '{invites_count}',
       to_jsonb(least(10, greatest(0,
         case when coalesce(progress->>'invites_count', '') ~ '^-?[0-9]+$'
              then (progress->>'invites_count')::int else 0 end) + 1)))
   where user_id = inviter;
  return 'ok';
end $$;
revoke all on function public.claim_referral(text, text) from public, anon;
grant execute on function public.claim_referral(text, text) to authenticated;

create or replace function public.my_referral_count()
returns int language sql security definer set search_path = public as $$
  select least(10, count(*)::int) from public.referrals
  where inviter_user_id = auth.uid();
$$;
revoke all on function public.my_referral_count() from public, anon;
grant execute on function public.my_referral_count() to authenticated;

-- Verify (SQL Editor):
--   select public.nickname_taken('some-nick');
--   select * from public.verified_nicknames(array['some-nick']);
--   select status, count(*) from public.challenges group by 1;
--   select count(*) from public.referrals;
