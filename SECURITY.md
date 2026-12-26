# TRAP TOWN 10 — security notes (v6 audit, updated v19, 2026-12-26)

## What protects players
- No passwords anywhere: Supabase magic-link / email OTP only, attempt-limited by Supabase, plus a 60s client cooldown on link requests.
- `profiles` table RLS: a signed-in player can read/write only their own row (`auth.uid() = user_id`).
- Tournament entries (after `supabase-tournaments.sql` runs): insert/update only when the row nickname matches the signed-in player's profile nickname. Public read of nicknames/scores only.
- Challenge stakes bounded in DB (0–500 coins, target 0–20,000). Friend-challenge links are verified against the cloud row before accepting — stake/target in the URL are never trusted; unverified links are capped at 100 coins.
- Scores sanity-capped at 20,000 and levels at 10 everywhere they are stored/compared. First submitted score per tournament round counts (no re-rolls).
- Nicknames stripped of `<>"'`\` and control characters; React escapes all rendered text; no `dangerouslySetInnerHTML`/`eval` in game code (only in the unused template `src/components/ui/chart.jsx`, which is not imported).
- CSP meta restricts scripts/styles/connect to self + Google Fonts + Supabase + FormSubmit (+ AdSense domains, ads not active). Referrer-Policy strict-origin.
- Queue joins have a 30s anti-spam cooldown; accepting a queued battle is atomic (only one acceptor wins).

## Honest limits
- The coin/gem economy is client-side (localStorage + own cloud profile row). A technical player can edit their own balance. This is acceptable while prizes are virtual-only with no cash value; before any real-money feature, balances and tournament payouts must move to server-side functions.
- Tournament/queue real-player features need the SQL files run in Supabase; until then brackets run locally vs labeled BOTs and matchmaking requires registration.
- Account deletion removes the profile row + local data; deleting the underlying auth identity needs a server admin action (documented in the Deletion page).

## v16 hardening (2026-12-26) — run `supabase-security-v16.sql`
- Nickname binding: unique case-insensitive nickname index; DB trigger locks a registered nickname to its auth user (no rename into/away), forces profile email to the auth email and progress JSON nickname/user to match the row. Guests cannot start a profile under a registered nickname (`nickname_taken` RPC); a registration collision gets a suffixed nickname, never the victim's. Registered nicknames show a ✓ badge (`verified_nicknames` RPC) on leaderboard/friends/settings; guest copycats are visibly unverified.
- Challenge replay: friend/queue challenges are single-use. Accept is an atomic server transition (open→claimed / queue→matched) bound to the acceptor's account, then claimed/matched→played on settle; played/cancelled/expired are terminal, stake/target/creator immutable, self-accept blocked, 7-day expiry (DB trigger + RLS). The code is also burned on-device at accept time, so quit/reload/re-opening the link cannot replay it. Codes are now crypto-random 8-char. Creating a challenge requires the cloud row (guest creation refunds the stake instead of issuing a replayable link). Leaving the queue refunds only if the row was really deleted (no refund-after-match minting).
- Quit rewards: quitting mid-run forfeits everything — no coins/gems/run bonus/bot bonus/daily bonus/quests/achievements/games-played credit, no best-score credit, pending challenge stake lost even if ahead of target, tournament score locked at quit value (no retry farming). Reviving after the end screen no longer double-pays run/bot/daily bonuses.
- Invite farm: one invite bonus per device ever (markers survive profile deletion/reset), inviter must be a registered player and never a nickname used on the same device, and the old same-device local inviter credit is removed. Inviter credit is server-side only (`claim_referral`): registered invitee, one claim per invitee account AND per device hash, max 10 credited invites per inviter, max 3/day. Invite tier claims are bounds-checked.
- Groups/members/chat/tournament rows now carry `user_id` and RLS binds nickname+user to the signed-in profile (previously any authenticated user could write rows under any nickname).
- Ordering: run the SQL before/with deploying the v16 client. Until then challenge accept fails closed (stake refunded, "already played") rather than allowing replay.

## v18–v19 audit notes (2026-12-26)
- `equip()` now canonicalizes the item and requires ownership (starter cosmetics excepted); shop toast only reports success when equip actually applied.
- Profile normalization clamps numeric fields (no negative balances, map/hearts/score caps), dedupes equipped cards (double-counted effects) and owned lists, and drops equipped cards the player does not own.
- Tournament and 1v1 runs always play Map 1 for both sides (fair difficulty); daily-challenge best now also reflects a revived segment without double-paying bonuses.
- TRAP PASS XP/tiers are client-side like the rest of the virtual economy; tier claims are canonicalized and bounds-checked in `claimPassTier`.
- `npm run audit` (27 checks) gates deploys: version sync, displayed odds vs actual rolls, i18n key/placeholder parity for all files × 10 languages, catalogue id uniqueness, daily-quest determinism, score caps, seeded-RNG determinism, LEVEL_HOW/legal/onboarding parity, ISO week boundaries, pass tiers.
