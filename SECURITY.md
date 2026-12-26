# IMPOSSIBLE 10 — security notes (v6 audit, 2026-12-26)

## What protects players
- No passwords anywhere: Supabase magic-link / email OTP only, attempt-limited by Supabase, plus a 60s client cooldown on link requests.
- `profiles` table RLS: a signed-in player can read/write only their own row (`auth.uid() = user_id`).
- Tournament entries (after `supabase-tournaments.sql` runs): insert/update only when the row nickname matches the signed-in player's profile nickname. Public read of nicknames/scores only.
- Challenge stakes bounded in DB (0–500 coins, target 0–20,000). Friend-challenge links are verified against the cloud row before accepting — stake/target in the URL are never trusted; unverified links are capped at 100 coins.
- Scores sanity-capped at 20,000 and levels at 10 everywhere they are stored/compared. First submitted score per tournament round counts (no re-rolls).
- Nicknames stripped of `<>"'`\` and control characters; React escapes all rendered text; no `dangerouslySetInnerHTML`/`eval` in app code.
- CSP meta restricts scripts/styles/connect to self + Google Fonts + Supabase + FormSubmit (+ AdSense domains, ads not active). Referrer-Policy strict-origin.
- Queue joins have a 30s anti-spam cooldown; accepting a queued battle is atomic (only one acceptor wins).

## Honest limits
- The coin/gem economy is client-side (localStorage + own cloud profile row). A technical player can edit their own balance. This is acceptable while prizes are virtual-only with no cash value; before any real-money feature, balances and tournament payouts must move to server-side functions.
- Tournament/queue real-player features need the SQL files run in Supabase; until then brackets run locally vs labeled BOTs and matchmaking requires registration.
- Account deletion removes the profile row + local data; deleting the underlying auth identity needs a server admin action (documented in the Deletion page).
