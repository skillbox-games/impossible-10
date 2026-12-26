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
