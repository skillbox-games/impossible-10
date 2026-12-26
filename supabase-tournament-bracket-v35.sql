-- TRAP TOWN 10 v35: tournament bracket authority moves server-side.
-- Run ONCE in Supabase SQL Editor (project smbdkoticbximbnwsgfj),
-- AFTER supabase-security-v21.sql (and v23 nickname change if used).
-- Safe to re-run (idempotent: if-not-exists / create-or-replace /
-- drop-policy-if-exists throughout; re-running never resets a bracket).
--
-- ORDER MATTERS: deploy the v35 client FIRST, then run this file.
-- The v35 client works before this runs (RPC-missing fallback to the
-- old local/direct-write behaviour) and switches to the RPCs below
-- automatically once they exist. An OLD cached client after this runs
-- can no longer write tournament_entries directly (writes are revoked
-- below) and must refresh — that is deliberate: direct writes are how
-- a 9th player could pay and spectate, and how scores could be forged
-- into rounds the player never reached.
--
-- What this adds:
--   * public.tournaments: one row per cup (waiting -> started ->
--     finished, started_at/finished_at, champion snapshot).
--   * Entries bound to user_id + nickname (unique per cup), max 8 REAL
--     entries enforced under a row lock in join_tournament (the 9th
--     join is REJECTED with reason 'full' so the client refunds the
--     entry coins instead of spectating). No waitlist: a rejected
--     player keeps their coins and can join the next cup.
--   * Seeding is assigned server-side at start (join order), empty
--     slots are filled with clearly labeled BOT rows (is_bot=true)
--     whose round scores are precomputed with the exact deterministic
--     hash the client used before, so existing brackets don't change.
--   * submit_tournament_score validates: authenticated owner, bracket
--     started, player actually in that round (won the previous one),
--     first score per round only, score 0..20000, no edits.
--   * leave_tournament only before start (or for an unseeded legacy
--     overflow entry) and only with no scores — refund-safe.
--   * get_tournament_bracket returns the seeded bracket, matches,
--     placements and champion. Champion/placement are derived
--     server-side; a finished bracket is finalized on submit/start/read.
-- Coins/gems/trophies are in-game only. No real money, ever.
--
-- Do NOT re-run supabase-grants-fix.sql, supabase-security-v15.sql,
-- v16, v21 or supabase-nickname-change-v23.sql after this file: they
-- restore direct-write policies / a guard that knows nothing about
-- seeds and BOT rows, reopening the holes this file closes.

-- ============================================================
-- 1) Schema: tournaments table + seeded/BOT entry columns.
-- ============================================================
create table if not exists public.tournaments (
  tournament_key text primary key,
  status text not null default 'waiting'
    check (status in ('waiting', 'started', 'finished')),
  created_by uuid,
  created_at timestamptz not null default now(),
  started_at timestamptz,
  finished_at timestamptz,
  champion_nickname text,
  champion_is_bot boolean
);
alter table public.tournament_entries
  add column if not exists user_id uuid default auth.uid();
alter table public.tournament_entries
  add column if not exists seed int;
alter table public.tournament_entries
  add column if not exists is_bot boolean not null default false;
alter table public.tournament_entries
  add column if not exists bot_id text;
alter table public.tournament_entries
  add column if not exists placement int;

do $$
begin
  alter table public.tournament_entries
    add constraint tournament_entries_seed_bounds
    check (seed is null or seed between 1 and 8);
exception when duplicate_object then null;
end $$;
do $$
begin
  alter table public.tournament_entries
    add constraint tournament_entries_placement_bounds
    check (placement is null or placement in (1, 2, 3, 5));
exception when duplicate_object then null;
end $$;

-- One seeded slot and one BOT identity per cup. One real entry per
-- account per cup (warning only if legacy duplicates block the index;
-- join_tournament still enforces it under the tournament row lock).
create unique index if not exists tournament_entries_seed_unique
  on public.tournament_entries (tournament_key, seed)
  where seed is not null;
create unique index if not exists tournament_entries_bot_unique
  on public.tournament_entries (tournament_key, bot_id)
  where bot_id is not null;
do $$
begin
  create unique index if not exists tournament_entries_user_unique
    on public.tournament_entries (tournament_key, user_id)
    where user_id is not null and not is_bot;
exception when others then
  raise warning 'tournament_entries_user_unique NOT created (%). Resolve duplicate entries and re-run.', sqlerrm;
end $$;

-- Backfill a tournaments row for every cup that already has entries.
-- Status stays 'waiting': the first start (8 full / wait elapsed /
-- manual) seeds the existing entries in join order — the same order
-- the client bracket used — and fills BOT slots, preserving any
-- scores already submitted.
insert into public.tournaments (tournament_key)
select distinct tournament_key from public.tournament_entries
on conflict (tournament_key) do nothing;

-- ============================================================
-- 2) Helpers: key window, deterministic BOT scores (exact replica
--    of the client's FNV hash in src/lib/tournaments.js), bracket
--    state derivation, finalize, and the locked start transition.
--    Internal only: execute is revoked from anon/authenticated.
-- ============================================================
create or replace function public.tournament_key_current(p_key text)
returns boolean language sql stable security definer set search_path = public as $$
  select coalesce(p_key, '') ~ '^(daily-[0-9]{4}-[0-9]{2}-[0-9]{2}|weekly-[0-9]{4}-W[0-9]{2})$'
    and p_key in (
      'daily-' || to_char(current_date - 1, 'YYYY-MM-DD'),
      'daily-' || to_char(current_date, 'YYYY-MM-DD'),
      'daily-' || to_char(current_date + 1, 'YYYY-MM-DD'),
      'weekly-' || to_char(now() - interval '7 days', 'IYYY-"W"IW'),
      'weekly-' || to_char(now(), 'IYYY-"W"IW'),
      'weekly-' || to_char(now() + interval '7 days', 'IYYY-"W"IW'));
$$;

-- JS: h=2166136261; h ^= code; h = Math.imul(h, 16777619);
-- ratio = (h >>> 0) / 4294967295. Unsigned mod-2^32 arithmetic is
-- identical to signed imul for the low 32 bits. Iterates UTF-16 code
-- units (JS charCodeAt), splitting astral characters into surrogate
-- pairs, so emoji nicknames hash identically on both sides.
create or replace function public.tournament_hash01(p_text text)
returns double precision language plpgsql immutable security definer set search_path = public as $$
declare
  h bigint := 2166136261;
  i int;
  cp int;
  unit int;
begin
  for i in 1 .. char_length(coalesce(p_text, '')) loop
    cp := ascii(substr(p_text, i, 1));
    if cp > 65535 then
      foreach unit in array array[
          55296 + ((cp - 65536) >> 10),
          56320 + ((cp - 65536) & 1023)] loop
        h := ((h # unit) * 16777619) % 4294967296;
      end loop;
    else
      h := ((h # cp) * 16777619) % 4294967296;
    end if;
  end loop;
  return h::double precision / 4294967295;
end $$;

create or replace function public.tournament_bot_score(p_key text, p_bot_id text, p_round text)
returns int language sql immutable security definer set search_path = public as $$
  -- round(numeric) is half-away-from-zero like JS Math.round for
  -- positive values; round(double) would be half-to-even.
  select round((
    (case p_round when 'qf' then 1500 when 'sf' then 2200 when 'f' then 3000 else 1500 end)
    * (0.55 + public.tournament_hash01(p_key || ':' || p_bot_id || ':' || p_round) * 0.95)
  )::numeric)::int;
$$;

-- Derive matches/winners/placements/champion from the seeded entries.
-- Pairings mirror the client seedOrder [0,7,3,4,1,6,2,5]:
-- qf (1v8)(4v5)(2v7)(3v6), sf winners in order, then the final.
-- Ties use the same deterministic hash as the client.
create or replace function public.tournament_bracket_state(p_key text)
returns jsonb language plpgsql stable security definer set search_path = public as $$
declare
  players jsonb;
  matches jsonb := '{}'::jsonb;
  placements jsonb := '{}'::jsonb;
  champion jsonb := null;
  current jsonb;
  round_matches jsonb;
  winners jsonb;
  r text;
  m jsonb;
  a jsonb;
  b jsonb;
  w jsonb;
  loser jsonb;
  sa int;
  sb int;
  pairs int[][] := array[array[1,8], array[4,5], array[2,7], array[3,6]];
  i int;
begin
  select coalesce(jsonb_object_agg(seed::text, jsonb_build_object(
      'seed', seed, 'nickname', nickname, 'is_bot', is_bot,
      'bot_id', bot_id, 'scores', scores)), '{}'::jsonb)
    into players
    from public.tournament_entries
    where tournament_key = p_key and seed between 1 and 8;
  if (select count(*) from jsonb_object_keys(players)) <> 8 then
    return jsonb_build_object('seeded', false, 'matches', '{}'::jsonb,
      'champion', null, 'placements', '{}'::jsonb);
  end if;
  current := '[]'::jsonb;
  for i in 1 .. 4 loop
    current := current || jsonb_build_array(jsonb_build_object(
      'a', players -> (pairs[i][1]::text),
      'b', players -> (pairs[i][2]::text)));
  end loop;
  foreach r in array array['qf', 'sf', 'f'] loop
    round_matches := '[]'::jsonb;
    winners := '[]'::jsonb;
    for m in select * from jsonb_array_elements(current) loop
      a := m -> 'a';
      b := m -> 'b';
      if a = 'null'::jsonb then a := null; end if;
      if b = 'null'::jsonb then b := null; end if;
      sa := case when a is null or not (a -> 'scores' ? r) then null
                 else (a -> 'scores' ->> r)::int end;
      sb := case when b is null or not (b -> 'scores' ? r) then null
                 else (b -> 'scores' ->> r)::int end;
      w := null;
      if a is not null and b is not null and sa is not null and sb is not null then
        if sa > sb then w := a;
        elsif sb > sa then w := b;
        elsif public.tournament_hash01(p_key || ':' || r || ':' || (a ->> 'nickname')) > 0.5
          then w := a;
        else w := b;
        end if;
        loser := case when (w ->> 'seed') = (a ->> 'seed') then b else a end;
        placements := placements || jsonb_build_object(loser ->> 'seed',
          case r when 'f' then 2 when 'sf' then 3 else 5 end);
      end if;
      round_matches := round_matches || jsonb_build_array(jsonb_build_object(
        'a', a, 'b', b, 'score_a', sa, 'score_b', sb, 'winner', w));
      winners := winners || jsonb_build_array(w);
    end loop;
    matches := matches || jsonb_build_object(r, round_matches);
    if r = 'f' then
      champion := winners -> 0;
      if champion = 'null'::jsonb then champion := null; end if;
      if champion is not null then
        placements := placements || jsonb_build_object(champion ->> 'seed', 1);
      end if;
    elsif jsonb_array_length(winners) = 4 then
      current := jsonb_build_array(
        jsonb_build_object('a', winners -> 0, 'b', winners -> 1),
        jsonb_build_object('a', winners -> 2, 'b', winners -> 3));
    else
      current := jsonb_build_array(
        jsonb_build_object('a', winners -> 0, 'b', winners -> 1));
    end if;
  end loop;
  return jsonb_build_object('seeded', true, 'matches', matches,
    'champion', champion, 'placements', placements);
end $$;

-- If the champion is decided, stamp the tournament finished and write
-- every seeded placement. Caller must hold (or take) the row lock;
-- this function locks the tournaments row itself, which is a no-op
-- re-lock when the caller already holds it in the same transaction.
create or replace function public.tournament_finalize(p_key text)
returns jsonb language plpgsql security definer set search_path = public as $$
declare
  st text;
  state jsonb;
  champ jsonb;
begin
  perform set_config('app.tournament_rpc', '1', true);
  select status into st from public.tournaments
    where tournament_key = p_key for update;
  state := public.tournament_bracket_state(p_key);
  champ := state -> 'champion';
  if champ = 'null'::jsonb then champ := null; end if;
  if st = 'started' and champ is not null then
    update public.tournaments
      set status = 'finished',
          finished_at = coalesce(finished_at, now()),
          champion_nickname = champ ->> 'nickname',
          champion_is_bot = (champ ->> 'is_bot')::boolean
      where tournament_key = p_key;
    update public.tournament_entries e
      set placement = (state -> 'placements' ->> (e.seed::text))::int
      where e.tournament_key = p_key and e.seed between 1 and 8
        and state -> 'placements' ? (e.seed::text);
  end if;
  return state;
end $$;

-- Locked start transition. Caller holds the tournaments row lock and
-- has verified status='waiting' and eligibility. Seeds real entries
-- in join order (overflow beyond 8 stays unseeded/spectator — only
-- possible for legacy rows joined before this file), fills the rest
-- with labeled BOT rows in src/lib/bots.js order, skipping any BOT
-- whose nickname collides with an existing entry.
create or replace function public.tournament_start_locked(p_key text)
returns void language plpgsql security definer set search_path = public as $$
declare
  next_seed int;
  bot record;
begin
  perform set_config('app.tournament_rpc', '1', true);
  with ranked as (
    select nickname,
           row_number() over (order by joined_at, nickname) as rn
      from public.tournament_entries
      where tournament_key = p_key and not is_bot)
  update public.tournament_entries e
    set seed = r.rn::int
    from ranked r
    where e.tournament_key = p_key and e.nickname = r.nickname
      and r.rn <= 8 and e.seed is null;
  select count(*) + 1 into next_seed
    from public.tournament_entries
    where tournament_key = p_key and seed between 1 and 8;
  for bot in
    select * from (values
      ('turbo', 'TurboGrandma'), ('noscope', 'xX_NoScope_Xx'),
      ('sloth', 'SleepySloth99'), ('toaster', 'ToasterReflex'),
      ('pixel', 'PixelPete'), ('moon', 'MoonBootMike'),
      ('queen', 'QuizQueen'), ('larry', 'LagSwitchLarry')
    ) as v(bot_id, nickname)
  loop
    exit when next_seed > 8;
    continue when exists (
      select 1 from public.tournament_entries
      where tournament_key = p_key
        and (nickname = bot.nickname or bot_id = bot.bot_id));
    insert into public.tournament_entries
      (tournament_key, nickname, scores, user_id, seed, is_bot, bot_id)
    values (p_key, bot.nickname, jsonb_build_object(
      'qf', public.tournament_bot_score(p_key, bot.bot_id, 'qf'),
      'sf', public.tournament_bot_score(p_key, bot.bot_id, 'sf'),
      'f',  public.tournament_bot_score(p_key, bot.bot_id, 'f')),
      null, next_seed, true, bot.bot_id);
    next_seed := next_seed + 1;
  end loop;
  update public.tournaments
    set status = 'started', started_at = coalesce(started_at, now())
    where tournament_key = p_key and status = 'waiting';
  perform public.tournament_finalize(p_key);
end $$;

revoke all on function public.tournament_key_current(text) from public, anon, authenticated;
revoke all on function public.tournament_hash01(text) from public, anon, authenticated;
revoke all on function public.tournament_bot_score(text, text, text) from public, anon, authenticated;
revoke all on function public.tournament_bracket_state(text) from public, anon, authenticated;
revoke all on function public.tournament_finalize(text) from public, anon, authenticated;
revoke all on function public.tournament_start_locked(text) from public, anon, authenticated;

-- ============================================================
-- 3) Guard triggers (defense in depth if direct-write grants are
--    ever restored). Privileged transitions require the
--    transaction-local flag only the RPCs above/below can set —
--    PostgREST callers cannot set arbitrary config. Owner/service
--    sessions (auth.uid() is null, e.g. SQL Editor) bypass, as in
--    the v21/v23 guards. Preserves every v21/v23 rule.
-- ============================================================
create or replace function public.tournaments_guard()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null then return new; end if;
  if tg_op = 'INSERT' then
    if coalesce(current_setting('app.tournament_rpc', true), '') <> '1' then
      -- Direct creation may only open a fresh waiting cup.
      new.status := 'waiting';
      new.started_at := null;
      new.finished_at := null;
      new.champion_nickname := null;
      new.champion_is_bot := null;
      new.created_by := auth.uid();
    end if;
    new.created_at := coalesce(new.created_at, now());
    return new;
  end if;
  if coalesce(current_setting('app.tournament_rpc', true), '') <> '1' then
    raise exception 'tournament state is server-managed' using errcode = '42501';
  end if;
  if new.tournament_key is distinct from old.tournament_key
     or (old.started_at is not null
         and new.started_at is distinct from old.started_at)
     or (old.finished_at is not null
         and new.finished_at is distinct from old.finished_at)
     or (old.status = 'started' and new.status = 'waiting')
     or (old.status = 'finished' and new.status <> 'finished') then
    raise exception 'tournament state cannot regress' using errcode = '42501';
  end if;
  return new;
end $$;
drop trigger if exists tournaments_guard on public.tournaments;
create trigger tournaments_guard before insert or update
  on public.tournaments
  for each row execute function public.tournaments_guard();

create or replace function public.tournament_entries_guard()
returns trigger language plpgsql security definer set search_path = public as $$
declare
  k text;
  v jsonb;
  st text;
  rpc boolean := coalesce(current_setting('app.tournament_rpc', true), '') = '1';
begin
  if auth.uid() is null then return new; end if;
  if tg_op = 'INSERT' then
    if new.is_bot then
      -- BOT rows are created only by the start transition.
      if not rpc
         or new.bot_id not in ('turbo','noscope','sloth','toaster',
                               'pixel','moon','queen','larry')
         or new.seed is null or new.seed not between 1 and 8
         or new.user_id is not null then
        raise exception 'bot entries are server-managed' using errcode = '42501';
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
      new.placement := null;
      new.joined_at := now();
      return new;
    end if;
    -- Real entry: current window, own profile nickname, empty scores,
    -- unseeded, cup still waiting and not already full. The cup row
    -- lock serializes concurrent joins so the 8-cap cannot be raced,
    -- even on a direct insert.
    if not public.tournament_key_current(new.tournament_key) then
      raise exception 'tournament is not in the current window' using errcode = '23514';
    end if;
    if not exists (select 1 from public.profiles p
                   where p.user_id = auth.uid() and p.nickname = new.nickname) then
      raise exception 'tournament entry must use your profile nickname'
        using errcode = '42501';
    end if;
    insert into public.tournaments (tournament_key, created_by)
    values (new.tournament_key, auth.uid())
    on conflict (tournament_key) do nothing;
    select status into st from public.tournaments
      where tournament_key = new.tournament_key for update;
    if st <> 'waiting' then
      raise exception 'tournament already started' using errcode = '23514';
    end if;
    if (select count(*) from public.tournament_entries
        where tournament_key = new.tournament_key and not is_bot) >= 8 then
      raise exception 'tournament is full' using errcode = '23514';
    end if;
    new.scores := '{}'::jsonb;
    new.joined_at := now();
    new.user_id := auth.uid();
    new.seed := null;
    new.bot_id := null;
    new.placement := null;
    return new;
  end if;
  -- UPDATE: identity immutable (nickname only via the v23 rename
  -- cascade), submitted scores immutable, new scores / seed /
  -- placement only through the RPC flag.
  if new.tournament_key is distinct from old.tournament_key
     or new.joined_at is distinct from old.joined_at
     or new.is_bot is distinct from old.is_bot
     or new.bot_id is distinct from old.bot_id
     or (old.user_id is not null and new.user_id is distinct from old.user_id) then
    raise exception 'tournament entry identity is immutable' using errcode = '42501';
  end if;
  if new.nickname is distinct from old.nickname
     and not exists (select 1 from public.profiles p
                     where p.user_id = old.user_id
                       and p.nickname = new.nickname) then
    raise exception 'tournament entry identity is immutable' using errcode = '42501';
  end if;
  if new.seed is distinct from old.seed
     and not (rpc and old.seed is null and new.seed between 1 and 8) then
    raise exception 'tournament seed is server-assigned' using errcode = '42501';
  end if;
  if new.placement is distinct from old.placement and not rpc then
    raise exception 'tournament placement is server-assigned' using errcode = '42501';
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
    if not (coalesce(old.scores, '{}'::jsonb) ? k) and not rpc then
      raise exception 'tournament scores are submitted via RPC' using errcode = '42501';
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

create or replace function public.tournament_entries_delete_guard()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null then return old; end if;
  if coalesce(current_setting('app.tournament_rpc', true), '') <> '1' then
    raise exception 'leave the tournament via RPC' using errcode = '42501';
  end if;
  return old;
end $$;
drop trigger if exists tournament_entries_delete_guard on public.tournament_entries;
create trigger tournament_entries_delete_guard before delete
  on public.tournament_entries
  for each row execute function public.tournament_entries_delete_guard();

-- v23 rename cascade, plus the champion snapshot follows the rename.
-- (Replaces the v23 function; its trigger already points at it. If
-- v23 was never run, this also installs the cascade harmlessly.)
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
  -- Tournaments before entries: same lock order as submit/finalize.
  begin
    perform set_config('app.tournament_rpc', '1', true);
    update public.tournaments set champion_nickname = new.nickname
     where champion_nickname = old.nickname
       and coalesce(champion_is_bot, false) = false;
    perform set_config('app.tournament_rpc', '', true);
  exception when others then
    perform set_config('app.tournament_rpc', '', true);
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

-- ============================================================
-- 4) RPCs. All return jsonb {ok, reason?, ...}; business rejections
--    are values, not exceptions, so the client can refund cleanly.
-- ============================================================

-- Join: nickname/user come from the caller's profile, never the
-- client. 9th real entry -> {ok:false, reason:'full'} (client
-- refunds). Joining the 8th slot auto-starts the bracket.
create or replace function public.join_tournament(p_key text)
returns jsonb language plpgsql security definer set search_path = public as $$
declare
  uid uuid := auth.uid();
  nick text;
  st text;
  real_count int;
  existing record;
begin
  if uid is null then
    return jsonb_build_object('ok', false, 'reason', 'auth_required');
  end if;
  select nickname into nick from public.profiles where user_id = uid;
  if nick is null then
    return jsonb_build_object('ok', false, 'reason', 'no_profile');
  end if;
  if not public.tournament_key_current(p_key) then
    return jsonb_build_object('ok', false, 'reason', 'invalid_key');
  end if;
  perform set_config('app.tournament_rpc', '1', true);
  insert into public.tournaments (tournament_key, created_by)
  values (p_key, uid) on conflict (tournament_key) do nothing;
  select status into st from public.tournaments
    where tournament_key = p_key for update;
  select * into existing from public.tournament_entries
    where tournament_key = p_key and not is_bot
      and (user_id = uid or nickname = nick)
    limit 1;
  if found then
    if existing.user_id is not null and existing.user_id <> uid then
      return jsonb_build_object('ok', false, 'reason', 'nickname_taken',
        'status', st);
    end if;
    if existing.user_id is null then
      -- Claim a legacy pre-user_id row that carries my nickname.
      update public.tournament_entries set user_id = uid
        where tournament_key = p_key and nickname = existing.nickname;
    end if;
    select count(*) into real_count from public.tournament_entries
      where tournament_key = p_key and not is_bot;
    return jsonb_build_object('ok', true, 'already_joined', true,
      'status', st, 'real_count', real_count);
  end if;
  if st <> 'waiting' then
    return jsonb_build_object('ok', false, 'reason', 'started', 'status', st);
  end if;
  select count(*) into real_count from public.tournament_entries
    where tournament_key = p_key and not is_bot;
  if real_count >= 8 then
    return jsonb_build_object('ok', false, 'reason', 'full',
      'status', st, 'real_count', real_count);
  end if;
  insert into public.tournament_entries
    (tournament_key, nickname, scores, user_id)
  values (p_key, nick, '{}'::jsonb, uid);
  real_count := real_count + 1;
  if real_count >= 8 then
    perform public.tournament_start_locked(p_key);
    select status into st from public.tournaments where tournament_key = p_key;
  end if;
  return jsonb_build_object('ok', true, 'status', st,
    'real_count', real_count);
end $$;
revoke all on function public.join_tournament(text) from public, anon;
grant execute on function public.join_tournament(text) to authenticated;

-- Start: eligible when 8 real entries are in, when the first entry
-- has waited 10 minutes (mirrors the client's WAIT_MS; any signed-in
-- player may trigger that deterministic lock-in), or manually by an
-- entrant (the existing "Start now" button, any joined player).
-- Idempotent: starting a started/finished cup returns ok.
create or replace function public.start_tournament(p_key text, p_manual boolean default false)
returns jsonb language plpgsql security definer set search_path = public as $$
declare
  uid uuid := auth.uid();
  st text;
  real_count int;
  first_joined timestamptz;
  is_entrant boolean;
begin
  if uid is null then
    return jsonb_build_object('ok', false, 'reason', 'auth_required');
  end if;
  if coalesce(p_key, '') !~ '^(daily-[0-9]{4}-[0-9]{2}-[0-9]{2}|weekly-[0-9]{4}-W[0-9]{2})$' then
    return jsonb_build_object('ok', false, 'reason', 'invalid_key');
  end if;
  perform set_config('app.tournament_rpc', '1', true);
  insert into public.tournaments (tournament_key, created_by)
  values (p_key, uid) on conflict (tournament_key) do nothing;
  select status into st from public.tournaments
    where tournament_key = p_key for update;
  if st <> 'waiting' then
    return jsonb_build_object('ok', true, 'already_started', true, 'status', st);
  end if;
  select count(*), min(joined_at),
         coalesce(bool_or(user_id = uid), false)
    into real_count, first_joined, is_entrant
    from public.tournament_entries
    where tournament_key = p_key and not is_bot;
  if real_count = 0 then
    return jsonb_build_object('ok', false, 'reason', 'no_entries', 'status', st);
  end if;
  if not (real_count >= 8
          or first_joined <= now() - interval '10 minutes'
          or (coalesce(p_manual, false) and is_entrant)) then
    return jsonb_build_object('ok', false,
      'reason', case when coalesce(p_manual, false) and not is_entrant
                     then 'not_entrant' else 'too_early' end,
      'status', st, 'real_count', real_count);
  end if;
  perform public.tournament_start_locked(p_key);
  select status into st from public.tournaments where tournament_key = p_key;
  return jsonb_build_object('ok', true, 'status', st, 'real_count', real_count);
end $$;
revoke all on function public.start_tournament(text, boolean) from public, anon;
grant execute on function public.start_tournament(text, boolean) to authenticated;

-- Submit one round score. Validates ownership, started bracket,
-- actually being in that round (seeded, and for sf/f the winner of
-- the previous match), first-score-only, and the 20000 cap.
create or replace function public.submit_tournament_score(p_key text, p_round text, p_score int)
returns jsonb language plpgsql security definer set search_path = public as $$
declare
  uid uuid := auth.uid();
  nick text;
  st text;
  entry record;
  state jsonb;
  in_round boolean;
  champ jsonb;
begin
  if uid is null then
    return jsonb_build_object('ok', false, 'reason', 'auth_required');
  end if;
  if p_round not in ('qf', 'sf', 'f') then
    return jsonb_build_object('ok', false, 'reason', 'invalid_round');
  end if;
  if p_score is null or p_score < 0 or p_score > 20000 then
    return jsonb_build_object('ok', false, 'reason', 'invalid_score');
  end if;
  select nickname into nick from public.profiles where user_id = uid;
  perform set_config('app.tournament_rpc', '1', true);
  select status into st from public.tournaments
    where tournament_key = p_key for update;
  if st is null or st = 'waiting' then
    return jsonb_build_object('ok', false, 'reason', 'not_started',
      'status', coalesce(st, 'waiting'));
  end if;
  if st = 'finished' then
    return jsonb_build_object('ok', false, 'reason', 'finished', 'status', st);
  end if;
  select * into entry from public.tournament_entries
    where tournament_key = p_key and not is_bot
      and (user_id = uid or (user_id is null and nickname = nick))
    limit 1;
  if not found then
    return jsonb_build_object('ok', false, 'reason', 'not_joined', 'status', st);
  end if;
  if entry.user_id is null then
    update public.tournament_entries set user_id = uid
      where tournament_key = p_key and nickname = entry.nickname;
  end if;
  if entry.seed is null then
    return jsonb_build_object('ok', false, 'reason', 'not_in_bracket',
      'status', st);
  end if;
  if coalesce(entry.scores, '{}'::jsonb) ? p_round then
    return jsonb_build_object('ok', false, 'reason', 'already_submitted',
      'status', st, 'score', (entry.scores ->> p_round)::int);
  end if;
  state := public.tournament_bracket_state(p_key);
  select exists (
    select 1 from jsonb_array_elements(state -> 'matches' -> p_round) m
    where (m -> 'a' ->> 'seed')::int = entry.seed
       or (m -> 'b' ->> 'seed')::int = entry.seed)
    into in_round;
  if not coalesce(in_round, false) then
    return jsonb_build_object('ok', false, 'reason', 'not_in_round',
      'status', st);
  end if;
  update public.tournament_entries
    set scores = coalesce(scores, '{}'::jsonb)
                 || jsonb_build_object(p_round, p_score)
    where tournament_key = p_key and nickname = entry.nickname;
  state := public.tournament_finalize(p_key);
  select status into st from public.tournaments where tournament_key = p_key;
  champ := state -> 'champion';
  if champ = 'null'::jsonb then champ := null; end if;
  return jsonb_build_object('ok', true, 'status', st, 'score', p_score,
    'placement', case when state -> 'placements' ? (entry.seed::text)
                      then (state -> 'placements' ->> (entry.seed::text))::int
                      else null end,
    'champion', case when champ is null then null
                     else jsonb_build_object(
                       'nickname', champ ->> 'nickname',
                       'is_bot', (champ ->> 'is_bot')::boolean) end);
end $$;
revoke all on function public.submit_tournament_score(text, text, int) from public, anon;
grant execute on function public.submit_tournament_score(text, text, int) to authenticated;

-- Leave: refund-safe state only — before start (or an unseeded
-- legacy overflow entry that never got a bracket slot) and with no
-- submitted scores. The client refunds entry coins only on ok=true.
create or replace function public.leave_tournament(p_key text)
returns jsonb language plpgsql security definer set search_path = public as $$
declare
  uid uuid := auth.uid();
  nick text;
  st text;
  entry record;
begin
  if uid is null then
    return jsonb_build_object('ok', false, 'reason', 'auth_required');
  end if;
  select nickname into nick from public.profiles where user_id = uid;
  perform set_config('app.tournament_rpc', '1', true);
  select status into st from public.tournaments
    where tournament_key = p_key for update;
  select * into entry from public.tournament_entries
    where tournament_key = p_key and not is_bot
      and (user_id = uid or (user_id is null and nickname = nick))
    limit 1;
  if not found then
    return jsonb_build_object('ok', false, 'reason', 'not_joined',
      'status', coalesce(st, 'waiting'));
  end if;
  if coalesce(entry.scores, '{}'::jsonb) <> '{}'::jsonb then
    return jsonb_build_object('ok', false, 'reason', 'has_scores',
      'status', coalesce(st, 'waiting'));
  end if;
  if coalesce(st, 'waiting') <> 'waiting' and entry.seed is not null then
    return jsonb_build_object('ok', false, 'reason', 'already_started',
      'status', st);
  end if;
  delete from public.tournament_entries
    where tournament_key = p_key and nickname = entry.nickname;
  return jsonb_build_object('ok', true, 'refundable', true,
    'status', coalesce(st, 'waiting'));
end $$;
revoke all on function public.leave_tournament(text) from public, anon;
grant execute on function public.leave_tournament(text) to authenticated;

-- Bracket read: public (nicknames/scores were already public),
-- seeded entries incl. labeled BOT rows, matches with winners,
-- placements and champion. Lazily finalizes a decided bracket.
create or replace function public.get_tournament_bracket(p_key text)
returns jsonb language plpgsql security definer set search_path = public as $$
declare
  t record;
  state jsonb;
  champ jsonb;
  entries jsonb;
  real_count int;
begin
  if coalesce(p_key, '') !~ '^(daily-[0-9]{4}-[0-9]{2}-[0-9]{2}|weekly-[0-9]{4}-W[0-9]{2})$' then
    return jsonb_build_object('ok', false, 'reason', 'invalid_key',
      'entries', '[]'::jsonb);
  end if;
  perform set_config('app.tournament_rpc', '1', true);
  -- No row lock on the plain read path (clients poll this); only
  -- tournament_finalize locks, and only for a started bracket.
  select * into t from public.tournaments where tournament_key = p_key;
  if not found then
    if not exists (select 1 from public.tournament_entries
                   where tournament_key = p_key) then
      return jsonb_build_object('ok', true, 'key', p_key,
        'status', 'waiting', 'started_at', null, 'finished_at', null,
        'real_count', 0, 'champion', null, 'matches', '{}'::jsonb,
        'entries', '[]'::jsonb);
    end if;
    insert into public.tournaments (tournament_key) values (p_key)
    on conflict (tournament_key) do nothing;
    select * into t from public.tournaments where tournament_key = p_key;
  end if;
  state := case when t.status = 'started'
                then public.tournament_finalize(p_key)
                else public.tournament_bracket_state(p_key) end;
  select * into t from public.tournaments where tournament_key = p_key;
  champ := state -> 'champion';
  if champ = 'null'::jsonb then champ := null; end if;
  select count(*) into real_count from public.tournament_entries
    where tournament_key = p_key and not is_bot;
  select coalesce(jsonb_agg(jsonb_build_object(
      'nickname', e.nickname,
      'scores', coalesce(e.scores, '{}'::jsonb),
      'joined_at', e.joined_at,
      'seed', e.seed,
      'is_bot', e.is_bot,
      'bot_id', e.bot_id,
      'placement', coalesce(e.placement,
        case when e.seed is not null
                  and state -> 'placements' ? (e.seed::text)
             then (state -> 'placements' ->> (e.seed::text))::int
             else null end))
    order by e.seed nulls last, e.joined_at, e.nickname), '[]'::jsonb)
    into entries
    from public.tournament_entries e
    where e.tournament_key = p_key;
  return jsonb_build_object('ok', true, 'key', p_key,
    'status', t.status, 'started_at', t.started_at,
    'finished_at', t.finished_at, 'real_count', real_count,
    'champion', case when champ is null then null
                     else jsonb_build_object(
                       'nickname', champ ->> 'nickname',
                       'is_bot', (champ ->> 'is_bot')::boolean) end,
    'matches', state -> 'matches',
    'entries', entries);
end $$;
revoke all on function public.get_tournament_bracket(text) from public;
grant execute on function public.get_tournament_bracket(text) to anon, authenticated;

-- ============================================================
-- 5) RLS + grants: brackets are publicly readable; every write
--    goes through the RPCs above. Direct insert/update/delete on
--    both tables is revoked (old clients must refresh, see header).
-- ============================================================
alter table public.tournaments enable row level security;
alter table public.tournament_entries enable row level security;

drop policy if exists tournaments_select on public.tournaments;
create policy tournaments_select on public.tournaments
  for select using (true);

drop policy if exists "read tournament entries" on public.tournament_entries;
drop policy if exists "join tournament" on public.tournament_entries;
drop policy if exists "submit tournament score" on public.tournament_entries;
drop policy if exists "leave tournament" on public.tournament_entries;
drop policy if exists tourney_select on public.tournament_entries;
drop policy if exists tourney_insert on public.tournament_entries;
drop policy if exists tourney_update on public.tournament_entries;
drop policy if exists tourney_delete on public.tournament_entries;
create policy tourney_select on public.tournament_entries
  for select using (true);

revoke insert, update, delete on public.tournaments from anon, authenticated;
revoke insert, update, delete on public.tournament_entries from anon, authenticated;
grant select on public.tournaments to anon, authenticated;
grant select on public.tournament_entries to anon, authenticated;

-- Verify (SQL Editor, after running; replace the key with today's):
--   select * from public.tournaments order by created_at desc limit 5;
--   select public.get_tournament_bracket('daily-' || to_char(current_date, 'YYYY-MM-DD'));
--   select tournament_key, nickname, seed, is_bot, scores
--     from public.tournament_entries order by tournament_key, seed nulls last;
--   select policyname, cmd from pg_policies
--     where tablename in ('tournaments', 'tournament_entries');
