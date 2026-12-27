-- v45 admin gift distribution (owner 27.12: admin gives things to
-- registered players). Run ONCE in Supabase SQL Editor.
-- Security: only auth users listed in public.admin_users can call the
-- RPCs. The seed below marks the registered Codeliad account as admin
-- (identified server-side by its registered nickname). If Codeliad is
-- not a registered profile row, the seed inserts nothing and the RPCs
-- stay unusable — check with: select * from public.admin_users;

create table if not exists public.admin_users (
  user_id uuid primary key references auth.users(id) on delete cascade,
  created_at timestamptz not null default now()
);
alter table public.admin_users enable row level security;
-- No policies: nobody reads/writes this table from the client.
revoke all on public.admin_users from anon, authenticated;

insert into public.admin_users (user_id)
select user_id from public.profiles where lower(nickname) = 'codeliad'
on conflict (user_id) do nothing;

create table if not exists public.admin_gifts (
  id bigint generated always as identity primary key,
  admin_id uuid not null,
  target_nickname text not null, -- nickname, or '*' for everyone
  coins int not null default 0,
  gems int not null default 0,
  extra_lives int not null default 0,
  cards_each int not null default 0,
  recipients int not null default 0,
  idempotency_key text not null unique,
  created_at timestamptz not null default now()
);
alter table public.admin_gifts enable row level security;
revoke all on public.admin_gifts from anon, authenticated;

create or replace function public.is_game_admin()
returns boolean
language sql stable security definer set search_path = public
as $$ select exists (select 1 from public.admin_users where user_id = auth.uid()) $$;

-- Nicknames only — never emails or private data.
create or replace function public.admin_list_players()
returns table (nickname text)
language plpgsql stable security definer set search_path = public
as $$
begin
  if not public.is_game_admin() then raise exception 'not_admin'; end if;
  return query select p.nickname from public.profiles p order by lower(p.nickname);
end $$;

create or replace function public.admin_send_gift(
  p_nickname text,          -- target nickname, or null = everyone registered
  p_coins int default 0,
  p_gems int default 0,
  p_extra_lives int default 0,
  p_cards_each int default 0, -- copies of EVERY card
  p_key text default null     -- idempotency key (double-click safe)
)
returns int  -- number of recipients
language plpgsql security definer set search_path = public
as $$
declare
  v_coins int := least(greatest(coalesce(p_coins,0),0), 1000000);
  v_gems int := least(greatest(coalesce(p_gems,0),0), 100000);
  v_lives int := least(greatest(coalesce(p_extra_lives,0),0), 1000);
  v_cards int := least(greatest(coalesce(p_cards_each,0),0), 50);
  v_count int := 0;
  v_card_ids text[] := array['heart1','coin1','clock1','shield1','coin2','freeze2','skip1','revive1','steal1','group1','heart2','coin3','shield2','god1','steal2'];
  v_cards_json jsonb;
begin
  if not public.is_game_admin() then raise exception 'not_admin'; end if;
  if p_key is null or length(p_key) < 8 then raise exception 'bad_key'; end if;
  if exists (select 1 from public.admin_gifts where idempotency_key = p_key) then
    return (select recipients from public.admin_gifts where idempotency_key = p_key);
  end if;
  if v_coins = 0 and v_gems = 0 and v_lives = 0 and v_cards = 0 then
    raise exception 'empty_gift';
  end if;

  select coalesce(jsonb_object_agg(cid, v_cards), '{}'::jsonb) into v_cards_json
  from unnest(v_card_ids) as cid;

  with targets as (
    select user_id from public.profiles
    where p_nickname is null or lower(nickname) = lower(p_nickname)
  ), updated as (
    update public.profiles p set
      progress = p.progress
        || jsonb_build_object(
             'coins', coalesce((p.progress->>'coins')::numeric,0) + v_coins,
             'gems', coalesce((p.progress->>'gems')::numeric,0) + v_gems,
             'extra_lives', coalesce((p.progress->>'extra_lives')::numeric,0) + v_lives,
             'gift_notice', '🎁 +' || v_coins || ' 🪙 +' || v_gems || ' 💎 +' || v_lives || ' ❤️'
               || case when v_cards > 0 then ' 🎴x' || v_cards else '' end
           )
        || case when v_cards > 0 then jsonb_build_object('cards',
             (select coalesce(jsonb_object_agg(cid,
                least(coalesce((p.progress->'cards'->>cid)::numeric,0) + v_cards, 999)), '{}'::jsonb)
              from unnest(v_card_ids) as cid))
           else '{}'::jsonb end,
      updated_at = now()
    from targets t where p.user_id = t.user_id
    returning p.user_id
  )
  select count(*) into v_count from updated;

  if v_count = 0 then raise exception 'no_such_player'; end if;

  insert into public.admin_gifts
    (admin_id, target_nickname, coins, gems, extra_lives, cards_each, recipients, idempotency_key)
  values
    (auth.uid(), coalesce(p_nickname,'*'), v_coins, v_gems, v_lives, v_cards, v_count, p_key);
  return v_count;
end $$;

revoke all on function public.admin_list_players() from anon;
revoke all on function public.admin_send_gift(text,int,int,int,int,text) from anon;
grant execute on function public.admin_list_players() to authenticated;
grant execute on function public.admin_send_gift(text,int,int,int,int,text) to authenticated;

-- Verify after running:
--   select * from public.admin_users;            -- must have 1 row (Codeliad)
--   select count(*) from public.profiles where marketing_opt_in;  -- email opt-ins
