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
npm run audit   # 117 static checks: version sync, odds vs rolls,
                # i18n parity x10 languages, catalogues, RNG, weeks,
                # routes/links, no white-on-pale, overflow guards,
                # PWA/offline, magic-link-only, top-bar RTL (v25)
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
5 gems, enforced by the profiles guard trigger), then
`supabase-country.sql` (owner-run; adds the 2-letter `country_code`
and a SHA-256 `visitor_hash` of the random on-device id to the
private visit counter — owner stats then return `registered`,
`total_visits`, `unique_visitors` and a countries breakdown; no IP
or raw device id stored; the game counts plain visits until it
runs). Do not re-run
`supabase-grants-fix.sql` / `supabase-security-v15.sql` after v16/v21.
Security notes: `SECURITY.md`.

## Changelog

### v41 — 2026-12-26
- Truth fix: the beat-me banner no longer promises "win 250🪙" in any
  language — 250 is the new-player invite gift, not a duel prize, and
  existing players were promised coins beating a target never pays.
- Strict daily dates: `daily=2026-02-31` no longer rolls over to Mar 3
  and seeds a Daily Challenge that never existed (leap days still pass).
- Minute-precise, live reset countdowns everywhere ("0h 5m", never a
  bare "1h" at 23:55): EndScreen and home tick every 30s, home also
  rolls its date across midnight; shared `resetCountdown` (DST-safe).
  Countdown strings gain {m} in all 10 languages.
- Keyboard one-more-run: R / Enter on the result screen retries
  instantly (guarded against open sheets/modals, typing, shortcuts and
  focused buttons), with a fine-pointer-only hint in 10 languages.
- Blocked-storage safety: result/home/play no longer touch
  localStorage/sessionStorage unguarded in render/effects (throws in
  sandboxed contexts); share links get explicit `noopener`.
  Audit: 117 checks.

### v40 — 2026-12-26
- Retention 1: every result/daily share link is now a personal beat-me
  duel (`?ref=<nick>&beat=<score>&lvl=<level>[&daily=<date>]`,
  display-only — clamped, never trusted for payouts; the 250🪙 stays
  the separate invite gift). Landing shows a "Beat <nick>" banner above
  guest PLAY and on home; the target rides into the run (intro pill +
  HUD chase chip; a same-day daily target starts today's seeded Daily
  Challenge), EndScreen gives the verdict, and the rematch share swaps
  in your result as the new target.
- Retention 2: end-of-run claim strip. `recordRun` diffs claimable
  daily quest / mission / pass tier before vs after the run and
  EndScreen offers the one-tap claim above Share (canonical claim
  fns), or the single nearest incomplete goal with a progress bar
  ("1 more run = +90🪙").
- Retention 3: playing protects the streak — the first finished run of
  the day auto-claims the daily reward (same `claimDaily` math, toast
  + EndScreen chip), and every EndScreen ends with tomorrow's reward +
  Daily Challenge reset countdown. The PWA install card now waits for
  proven engagement (first new-best / daily claim) instead of any home
  visit; 14-day snooze unchanged. 15 new strings ×10 languages.
  Audit: 113 checks.

### v39 — 2026-12-26
- Creator payout double-pay fixed: claimed challenge codes accumulate
  across the payout loop and are marked claimed before paying (two
  wins in one visit no longer re-pay the first on the next visit).
- Group chat safety: control/bidi/zero-width characters stripped and
  the multilingual nickname profanity list now censors chat on send
  and on display (was 8 English words); cloud nicknames in
  queue/tournament/challenge rows are bidi-stripped too.
- Magic-link truth: legal pages (en/he + 8 summaries) and the welcome
  email no longer say "sign-in code / type the code" — sign-in is an
  emailed link. Arabic Level 3 tag corrected to 2.5s; rewarded-modal
  close label translated; Trophy Road claim canonicalizes its step
  server-style (no caller-supplied amounts); daily-quest claimed list
  bounded. Audit: 109 checks.

### v38 — 2026-12-26
- Economy tuning: level coins 8+4L (+4/map), run bonus 8L / win
  200+30·map; power-ups repriced 250–1200, direct skip 200+100L,
  chest 600 (coins 200–499, gems 4–8), packs 400/1000 coins and
  25 gems, max-hearts upgrades 40/150 gems, invite tiers sum to
  exactly 8,000. Bot bonus 60 coins capped at 3 paid wins/day
  (toast says when capped, in all 10 languages); boss gems 4 first
  win / 1 repeat; combined card+group coin multiplier capped at 3×.
  Audit: 105 checks.

### v37 — 2026-12-26
- Pause: ⏸ button + Esc/P + auto-pause when the tab hides. `paused` is a
  boolean over the current phase (not a phase), the overlay is fully
  opaque, and every level freezes its countdown plus non-countdown
  timers (memorize show windows, L1 timing, L5 spawns/tile life, L6
  reaction schedule, boss deadlines/playback) with elapsed-time refs
  shifted on resume — pausing can never stretch a trap window.
  Pause/resume strings in all 10 languages.
- PLAY fixes: bottom-nav PLAY now starts a run (it only went home),
  sharing one `useBeginRun` with the home/daily buttons; profile
  `ready` flips in a `finally`; a profile-save failure toasts and
  falls back to a guest run instead of dead-ending.
- Bundle-cache self-healing: chunk-guard also reloads once on failed
  `/assets/` SCRIPT/LINK loads, an inline boot watchdog in index.html
  (CSP-hash pinned) reloads once if the bundle never boots, reload
  guards are cleared after a successful boot, and `version.json` is
  checked on focus (never mid-run) with a one-tap update toast.
  Audit: 101 checks.

### v35 — 2026-12-26
- Tournament bracket authority prepared server-side
  (`supabase-tournament-bracket-v35.sql`, owner-run AFTER this deploy):
  join/start/submit/leave/bracket RPCs, 8-player cap enforced in the
  database (9th player rejected + refunded, never pays to spectate),
  server seeds + labeled BOT rows, first-score-only validated per
  round. Client falls back to the pre-v35 path until the SQL runs.
- Polish: modal stacking (tour before auto-popup), guest pack/shop
  taps now explain instead of doing nothing (10 languages), pack
  modal scrollable + Escape + dialog semantics, card equip
  aria-pressed, WelcomeGate focus trap, long-translation overflow,
  skin names translated in the top-bar picker.

### v31 — 2026-12-26
- A claimable daily reward now sits on the first home screen (one tap
  to claim) for returning players instead of inside the collapsed
  rewards section. Audit: 95 checks.

### v30 — 2026-12-26
- Mount grace: lethal-tap levels (2/5/6/7/8 + boss timing) ignore
  input for the first 350ms, so a stray second tap from the
  tap-anywhere intro can never kill a run that just started.
  Audit: 94 checks.

### v29 — 2026-12-26
- Language auto-detects from the device on first start (picker only
  when the device language is unsupported); flag row on the welcome
  gate switches anytime. HUD shows a "beat your best" chase chip when
  you reach your best level, in all 10 languages. Audit: 93 checks.

### v28 — 2026-12-26
- Level intro shows a 10-dot goal gradient (beaten traps ✓, current
  pulsing, boss 💀); end screen gets a sticky one-more-run + share bar
  so retry never needs a scroll; quick sound on/off in the play top
  bar (no Settings trip). Audit grows to 92 checks.

### v27 — 2026-12-26
- Fast lane: level intros adapt — new traps 5s (boss 8s, tutorial 6s),
  already-reached traps 2.2s, same-level retries 1.6s; tap anywhere on
  the intro to start. Level 1 result hold 1.9s → 1.1s pass / 1.5s fail,
  tap to continue instantly.
- Onboarding order: guest PLAY is the hero at the top of the welcome
  gate (registration below, no auto-focus keyboard); the tour and
  auto-popups wait until after the first finished run instead of
  stacking over the language picker/gate; invite auto-popup at most
  every 3 days for players with 3+ runs.
- Fixes: Daily Challenge from home now creates the guest profile first
  (runs used to go unsaved with no profile); fail-screen RETRY sits
  above the stats so it is reachable without scrolling.
- Tour opener reworded for its post-first-run slot in all 10 languages.
  Audit grows to 91 checks.

### v26 — 2026-12-26
- Raffle banner: crazy live raffles at 50 registered players, in-game
  prizes only, in all 10 languages; no fake player count shown.

### v25 — 2026-12-26
- PWA install prompt: benefit card (free / no store / full-screen) in
  10 languages, iOS "Add to Home Screen" steps, 14-day snooze, and
  early `beforeinstallprompt` capture so the prompt is never missed;
  global offline banner (including `/play`) with a back-online note.
- Share/manifest: 1200×630 share image for og/twitter large cards;
  manifest gains a stable id, categories and Play/Tournament shortcuts.
- Login is magic-link only: the code-entry field is removed from the
  welcome gate and register page — players just tap the emailed link
  (code verification stays dormant in the account lib).
- Top bar RTL fix: logical layout (grid + wrap, ps/pe) instead of
  physical push, the map label is always visible (league text
  truncates instead), and the avatar skin picker stays selectable
  and inside the viewport in Hebrew/Arabic.
- Audit grows to 67 checks guarding all of the above; no regressions
  in odds, i18n parity, routes, contrast or overflow checks.
