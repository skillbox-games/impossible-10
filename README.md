# TRAP TOWN 10 🏆

Free browser game: 10 maps × 10 trap levels, battle cards, knockout
tournaments vs real players, 1v1 coin battles, groups, leagues, a
daily challenge, a daily prize wheel and a free 20-tier TRAP PASS.
Only 1% beat Level 10.

**Play:** https://skillbox-games.github.io/trap-town-10/

- Guest play is unlimited and free forever. Registering (magic email link,
  no password) saves progress on any device, unlocks real-player modes
  and grants 10% off the shop for 48 hours.
- Level 10 is a five-phase boss (timing, reverse memory, green/red reflex,
  reverse word/number, Overdrive sprint) — one mistake ends it.
- 10 languages (en/he/ar/ru/es/pt/fr/de/hi/tr), RTL for Hebrew/Arabic.
- Prizes are virtual coins/gems/trophies only — no real money, ever.
  Premium packs and rewarded ads are labelled "coming soon" / in-app
  promo until a real payment/ad network is connected; no revenue is claimed.
- Empty tournament slots fill with clearly labeled BOT opponents.
- Nickname change in Settings: first change free, then 5 gems each,
  with validation/profanity filtering and uniqueness checks (server
  index/RPC for registered names, local store for guests).

## Tech
React + Vite + TanStack Router (hash routing), Tailwind, Supabase
(auth + Postgres with RLS), GitHub Pages hosting (single bundle +
chunk-guard reload, so deploys never strand cached pages).

## Develop / deploy
```bash
npm run audit   # 55 static checks: version sync, odds vs rolls,
                # i18n parity x10 languages, catalogues, RNG, weeks,
                # routes/links, no white-on-pale, overflow guards (v24)
npm run lint
npm run build   # -> dist/, pushed to the gh-pages branch
```
Version lives in `src/lib/version.js` + `<meta name="version">` in
`index.html` (audit enforces they match). Bump both on every deploy.

SQL setup files: `supabase-setup.sql`, `supabase-social.sql`,
`supabase-tournaments.sql`, `supabase-security-v16.sql`,
`supabase-no-duplicate-signup.sql`, `supabase-stats.sql`,
then `supabase-security-v21.sql` (owner-run; closes challenge/group
enumeration and tournament score forgery), then
`supabase-nickname-change-v23.sql` (owner-run; enables Settings
nickname change for registered players — first change free, then
5 gems, enforced by the profiles guard trigger). Do not re-run
`supabase-grants-fix.sql` / `supabase-security-v15.sql` after v16/v21.
Security notes: `SECURITY.md`.
