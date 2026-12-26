-- IMPOSSIBLE 10 social tables: friend challenges + groups.
-- Run once in Supabase SQL Editor (project smbdkoticbximbnwsgfj).
-- Until then the game uses local fallback + link/code challenges.
create table if not exists public.challenges (
  code text primary key, from_nick text, stake int, target int,
  status text default 'open', winner text, created_at timestamptz default now()
);
create table if not exists public.groups (
  code text primary key, name text, emoji text, owner text,
  created_at timestamptz default now()
);
create table if not exists public.group_members (
  group_code text references public.groups(code) on delete cascade,
  nickname text, score int default 0, donated int default 0,
  primary key (group_code, nickname)
);
alter table public.challenges enable row level security;
alter table public.groups enable row level security;
alter table public.group_members enable row level security;
create policy "read challenges" on public.challenges for select using (true);
create policy "write challenges" on public.challenges for insert with check (auth.role() = 'authenticated');
create policy "update challenges" on public.challenges for update using (auth.role() = 'authenticated');
create policy "read groups" on public.groups for select using (true);
create policy "write groups" on public.groups for insert with check (auth.role() = 'authenticated');
create policy "read members" on public.group_members for select using (true);
create policy "write members" on public.group_members for insert with check (auth.role() = 'authenticated');
create policy "update members" on public.group_members for update using (auth.role() = 'authenticated');

-- v8.5 group chat (re-run safe)
create table if not exists public.group_messages (
  id bigint generated always as identity primary key,
  group_code text not null, nickname text not null,
  body text not null check (char_length(body) between 1 and 200),
  created_at timestamptz not null default now()
);
alter table public.group_messages enable row level security;
drop policy if exists "read group messages" on public.group_messages;
drop policy if exists "send group message" on public.group_messages;
create policy "read group messages" on public.group_messages for select using (true);
create policy "send group message" on public.group_messages
  for insert with check (auth.role() = 'authenticated' and exists (
    select 1 from public.profiles p
    where p.user_id = auth.uid() and p.nickname = group_messages.nickname));
