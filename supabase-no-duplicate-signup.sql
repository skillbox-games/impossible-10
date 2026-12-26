-- TRAP TOWN 10: one account per email, block duplicate signups.
-- Run in Supabase SQL Editor (project smbdkoticbximbnwsgfj).
-- The game calls email_has_account() before a register attempt; if true it
-- shows "Already registered — log in" and never creates a second account.
-- (Supabase Auth itself already enforces one auth user per email.)

create or replace function public.email_has_account(p_email text)
returns boolean
language sql
security definer
set search_path = public, auth
as $$
  select exists (
    select 1 from auth.users where lower(email) = lower(trim(p_email))
  ) or exists (
    select 1 from public.profiles where lower(email) = lower(trim(p_email))
  );
$$;

revoke all on function public.email_has_account(text) from public;
grant execute on function public.email_has_account(text) to anon, authenticated;

-- Belt and braces: a profile email can belong to only one player.
create unique index if not exists profiles_email_unique_idx
  on public.profiles (lower(email))
  where email is not null and email <> '';
