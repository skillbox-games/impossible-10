// Static audit: run before every deploy (`npm run audit`).
// Catches the bug classes found in v18.3/v18.4: version drift between
// index.html and the UI, displayed odds that don't match the roll,
// and missing translation keys in any of the 10 languages.
import { readFileSync, readdirSync } from "node:fs";
import { APP_VERSION } from "../src/lib/version.js";
import {
  CHEST_ODDS, rollChest, MISSIONS, ACHIEVEMENTS, POWER_UPS, SKINS, FRAMES,
  EFFECTS, MAX_HEART_UPGRADES, PREMIUM_PACKS, STREAK_MILESTONES, dailyQuests,
  DAILY_REWARDS, PASS_TIERS, passTierForXp, comebackBonus,
} from "../src/lib/economy.js";
import { WHEEL_PRIZES, INVITE_TIERS, MAPS } from "../src/lib/maps.js";
import { RARITIES, CARDS, PACKS } from "../src/lib/cards.js";
import { levelPoints, makeRng, normalizeNick, randomGuestNick, resetCountdown } from "../src/lib/gameLogic.js";
import { LEGAL_UI, LEGAL_TRANSLATIONS } from "../src/components/legal/legalTranslations.js";
import { isoWeekKey, nextMondayReset } from "../src/lib/week.js";
import {
  GEO_URL, normalizeCountryCode, countryFromTimezone,
  countryFromLanguage, detectCountryCode,
} from "../src/lib/country.js";
import {
  normalizeVisitorHash, sha256Hex, visitorHash, visitPayloads,
} from "../src/lib/visitor.js";

let failures = 0;
const check = (name, ok, detail = "") => {
  console.log(`${ok ? "✅" : "❌"} ${name}${detail ? ` — ${detail}` : ""}`);
  if (!ok) failures++;
};

// 1. Version sync: index.html meta vs displayed APP_VERSION
const html = readFileSync(new URL("../index.html", import.meta.url), "utf8");
const meta = html.match(/<meta name="version" content="([^"]+)"/)?.[1];
check("version sync", meta === APP_VERSION.replace(/^v/, ""), `index.html=${meta} APP_VERSION=${APP_VERSION}`);

// 2. Displayed odds must sum to 100
const sum = (xs) => xs.reduce((a, b) => a + b, 0);
check("chest odds sum", Math.abs(sum(CHEST_ODDS.map((o) => o.chance)) - 100) < 1e-9,
  CHEST_ODDS.map((o) => o.chance).join("+"));
check("wheel weights sum", sum(WHEEL_PRIZES.map((p) => p.weight)) === 100);
check("card rarity weights sum",
  Math.abs(sum(Object.values(RARITIES).map((r) => r.weight)) - 100) < 1e-9);

// 3. Chest roll distribution matches displayed odds (seeded, ±1.5%)
let seed = 42;
const rand = () => { seed = (seed * 1103515245 + 12345) % 2147483648; return seed / 2147483648; };
const counts = { coins: 0, powerup: 0, gems: 0, cosmetic: 0 };
const N = 40000;
for (let i = 0; i < N; i++) counts[rollChest(rand).type]++;
const pct = (k) => (counts[k] / N) * 100;
const cosmeticShown = CHEST_ODDS[3].chance + CHEST_ODDS[4].chance;
check("chest roll ≈ displayed",
  Math.abs(pct("coins") - CHEST_ODDS[0].chance) < 1.5 &&
  Math.abs(pct("powerup") - CHEST_ODDS[1].chance) < 1.5 &&
  Math.abs(pct("gems") - CHEST_ODDS[2].chance) < 1.5 &&
  Math.abs(pct("cosmetic") - cosmeticShown) < 1.5,
  `coins ${pct("coins").toFixed(1)} powerup ${pct("powerup").toFixed(1)} gems ${pct("gems").toFixed(1)} cosmetic ${pct("cosmetic").toFixed(1)}`);

// 4. i18n key + {placeholder} parity across all 10 languages, all files.
// A missing key silently falls back to English; a dropped {n} silently
// eats a number — both must fail the audit, not ship.
const langs = ["en", "he", "ar", "ru", "es", "pt", "fr", "de", "hi", "tr"];
for (const file of ["i18n.js", "i18n2.js", "i18n3.js", "i18n4.js"]) {
  const src = readFileSync(new URL(`../src/lib/${file}`, import.meta.url), "utf8");
  const starts = langs.map((l) => ({ l, i: src.search(new RegExp(`(^|\\n)\\s*${l}:\\s*\\{`)) }));
  const byLang = {};
  starts.forEach((s, idx) => {
    let end = idx + 1 < starts.length ? starts[idx + 1].i : src.length;
    if (idx === starts.length - 1) { const c = src.indexOf("\n};", s.i); if (c > 0) end = c; }
    const map = new Map(); const dup = [];
    for (const m of src.slice(s.i, end).matchAll(/(?:^|[\s{,])"?([a-zA-Z][a-zA-Z0-9_]*)"?:\s*"((?:[^"\\]|\\.)*)"/gm)) {
      if (map.has(m[1])) dup.push(m[1]);
      map.set(m[1], m[2]);
    }
    byLang[s.l] = { map, dup };
  });
  // i18n.js appends most keys via Object.assign(D.<lang>, {...}) lines —
  // merge those too, or 356 keys per language escape the parity check.
  for (const lang of langs) {
    const line = src.split("\n").find((x) => x.startsWith(`Object.assign(D.${lang},`));
    if (!line) continue;
    for (const m of line.matchAll(/(?:^|[\s{,])"?([a-zA-Z][a-zA-Z0-9_]*)"?:\s*"((?:[^"\\]|\\.)*)"/gm)) {
      if (byLang[lang].map.has(m[1])) byLang[lang].dup.push(m[1]);
      byLang[lang].map.set(m[1], m[2]);
    }
  }
  const en = byLang.en.map;
  const problems = [];
  if (byLang.en.dup.length) problems.push(`en dup=${byLang.en.dup}`);
  for (const lang of langs.slice(1)) {
    const { map, dup } = byLang[lang];
    const missing = [...en.keys()].filter((k) => !map.has(k));
    const extra = [...map.keys()].filter((k) => !en.has(k));
    const ph = (v) => [...v.matchAll(/\{(\w+)\}/g)].map((x) => x[1]).sort().join(",");
    const phBad = [...en].filter(([k, v]) => map.has(k) && ph(v) !== ph(map.get(k))).map(([k]) => k);
    if (missing.length) problems.push(`${lang} missing=${missing.slice(0, 5)}`);
    if (extra.length) problems.push(`${lang} extra=${extra.slice(0, 5)}`);
    if (dup.length) problems.push(`${lang} dup=${dup.slice(0, 5)}`);
    if (phBad.length) problems.push(`${lang} placeholders=${phBad.slice(0, 5)}`);
  }
  check(`${file} parity`, problems.length === 0,
    problems.length ? problems.join("; ") : `${en.size} keys x 10 langs`);
}

// 5. Catalogue integrity: unique ids, sane rewards, displayed = actual.
const dupIds = (xs) => xs.map((x) => x.id).filter((id, i, a) => a.indexOf(id) !== i);
const catalogues = {
  missions: MISSIONS, achievements: ACHIEVEMENTS, cards: CARDS, packs: PACKS,
  shop: [...POWER_UPS, ...SKINS, ...FRAMES, ...EFFECTS, ...MAX_HEART_UPGRADES],
};
for (const [name, xs] of Object.entries(catalogues)) {
  check(`${name} ids unique`, dupIds(xs).length === 0, `${xs.length} entries`);
}
check("maps 1..10", MAPS.length === 10 && MAPS.every((m, i) => m.n === i + 1));
check("daily rewards 7 days", DAILY_REWARDS.length === 7
  && DAILY_REWARDS.every((r, i) => r.day === i + 1 && r.coins > 0));
check("streak milestones ascending",
  STREAK_MILESTONES.every((m, i) => i === 0 || m.at > STREAK_MILESTONES[i - 1].at));
check("invite tiers 10 ascending", INVITE_TIERS.length === 10
  && INVITE_TIERS.every((v, i) => i === 0 || v > INVITE_TIERS[i - 1]));
// Premium perks text must match the coins/gems fields it sells.
check("premium perks match fields", PREMIUM_PACKS.every((p) =>
  (!p.coins || p.perks.some((x) => x.includes(p.coins.toLocaleString("en-US"))))
  && (!p.gems || p.perks.some((x) => x.includes(String(p.gems))))));
// Daily quests: deterministic per date, always 3 distinct quests.
let questsOk = true;
for (let d = 1; d <= 28; d++) {
  const key = `2027-02-${String(d).padStart(2, "0")}`;
  const a = dailyQuests(key); const b = dailyQuests(key);
  if (a.length !== 3 || new Set(a.map((q) => q.id)).size !== 3
    || a.some((q, i) => q.id !== b[i].id)) questsOk = false;
}
check("daily quests deterministic x3", questsOk);
// Scoring bounds: a perfect 10-level run stays under the 20,000 cap used
// for challenges/leaderboards; slower never scores more.
let maxRun = 0;
for (let l = 1; l <= 10; l++) maxRun += levelPoints(l, 0, l);
check("max run score < 20000", maxRun < 20000, `max=${maxRun}`);
check("levelPoints monotonic in speed",
  levelPoints(5, 0, 1) >= levelPoints(5, 6000, 1)
  && levelPoints(5, 6000, 1) >= levelPoints(5, 999999, 1));
// Seeded RNG (daily challenge fairness): same seed, same stream, in [0,1).
const r1 = makeRng("daily-2026-12-26-L5"); const r2 = makeRng("daily-2026-12-26-L5");
let rngOk = true;
for (let i = 0; i < 1000; i++) { const v = r1(); if (v !== r2() || v < 0 || v >= 1) rngOk = false; }
check("seeded rng deterministic", rngOk);

// 6. LEVEL_HOW: exactly 10 how-to lines per language; legal summaries
// present for every language/page with identical key sets.
{
  const src = readFileSync(new URL("../src/lib/i18n.js", import.meta.url), "utf8");
  const lh = src.slice(src.indexOf("LEVEL_HOW"));
  const bad = langs.filter((l) => {
    const m = lh.match(new RegExp(`${l}:\\s*\\[([\\s\\S]*?)\\]`));
    return !m || (m[1].match(/"/g) || []).length / 2 !== 10;
  });
  check("LEVEL_HOW 10 per lang", bad.length === 0, bad.join(",") || "10 langs");
}
{
  const uiKeys = Object.keys(LEGAL_UI.en).sort().join(",");
  const uiOk = langs.every((l) => LEGAL_UI[l]
    && Object.keys(LEGAL_UI[l]).sort().join(",") === uiKeys
    && Object.values(LEGAL_UI[l]).every((v) => typeof v === "string" && v.length > 0));
  const pages = ["privacy", "terms", "cookies", "deletion", "contact", "accessibility"];
  const trOk = langs.slice(2).every((l) => LEGAL_TRANSLATIONS[l]
    && pages.every((p) => LEGAL_TRANSLATIONS[l][p]));
  check("legal translations parity", uiOk && trOk, "LEGAL_UI x10, summaries x8");
}

// 7. ISO week keys (weekly cup / team box reset boundaries).
{
  const cases = {
    "2026-12-26": "2026-W52", "2026-12-28": "2026-W53",
    "2027-01-01": "2026-W53", "2027-01-04": "2027-W01",
    "2025-12-29": "2026-W01",
  };
  const bad = Object.entries(cases)
    .filter(([d, want]) => isoWeekKey(new Date(`${d}T12:00:00`)) !== want);
  const monday = nextMondayReset(new Date("2026-12-26T12:00:00")); // Saturday
  check("iso week keys", bad.length === 0 && monday.getDay() === 1
    && monday.getHours() === 0, bad.map(([d]) => d).join(",") || "5 boundary dates");
}

// 8. Guide (v54): 12 pages x 10 languages in guideData.js.
{
  const src = readFileSync(new URL("../src/lib/guideData.js", import.meta.url), "utf8");
  const pagesPart = src.split("GUIDE_UI")[0];
  const bad = langs.filter((l) => !pagesPart.includes(`"${l}": [[`));
  check("guide 12 pages x10", bad.length === 0, bad.join(",") || "10 langs");
}

check("pass tiers 30 ascending", PASS_TIERS.length === 30
  && PASS_TIERS.every((t, i) => t.tier === i + 1 && t.xp === (i + 1) * 100 && t.coins > 0)
  && passTierForXp(0) === 0 && passTierForXp(2000) === 20 && passTierForXp(150) === 1);

// 9. Level difficulty floors: no map may make a level mathematically
// unwinnable (star supply, reaction window, timing tolerance).
{
  const read = (f) => readFileSync(new URL(`../src/components/levels/${f}`, import.meta.url), "utf8");
  const l5 = read("Level5StarCatch.jsx");
  const l6 = read("Level6GreenLight.jsx");
  const l1 = read("Level1Timing.jsx");
  const l9 = read("Level9Backwards.jsx");
  const l2 = read("Level2Stroop.jsx");
  const l4 = read("Level4MissingShape.jsx");
  const l7 = read("Level7OddEmoji.jsx");
  check("level difficulty floors",
    l5.includes("Math.min(20, 11 + map)") && l5.includes("Math.max(10000,")
    && l6.includes("Math.max(300,") && l1.includes("Math.max(70,")
    && l2.includes("Math.max(6500,") && l4.includes("Math.max(700,")
    && l7.includes("Math.max(1800,")
    && l9.includes("backwardsWordsForMap(map, lang)"),
    "L5 need/time, L6 reaction>=300ms, L1 tolerance>=70ms, L2/L4/L7 floors, L9 word tiers");
}

// 10. Every pure lib module imports cleanly in Node (top-level errors,
// circular-import breakage) — browser-only modules excluded.
{
  const pure = ["a11y", "bots", "cards", "discount", "economy", "gameData", "gameLogic",
    "i18n", "i18n2", "i18n3", "i18n4", "maps", "profileApi", "registrationEmail",
    "secretNumber", "share", "tournaments", "utils", "version", "week", "firstRun"];
  let bad = [];
  for (const name of pure) {
    try { await import(`../src/lib/${name}.js`); } catch (e) { bad.push(`${name}: ${e.message}`); }
  }
  check("pure lib modules import cleanly", bad.length === 0, bad.join(" | ") || `${pure.length} modules`);
}

// 11. Hostile/corrupt profile normalization: clamps, dedupes, ownership.
{
  const { normalizeProfile } = await import("../src/lib/profileApi.js");
  const p = normalizeProfile({
    nickname: "  Hacker<>  ", coins: -500, gems: "abc", unlocked_map: 99,
    current_map: -3, max_hearts: 99, best_level: 42, best_score: 999999,
    invites_count: 500, xp: -10,
    owned_skins: ["neon", "neon", 7, null, "fake_skin"], achievements: ["rich", "rich", "fake_ach"],
    equipped_skin: "champion", group_code: "GRP-00000000", coins2: 5,
    equipped_cards: ["shield1", "shield1", "not_owned_card", "fake_card"],
    cards: { shield1: 99, fake_card: 3 },
    invite_claimed: [1, 1, 99, "2"],
    map_progress: { 1: 99, 2: -5, 999: 5 },
  });
  check("hostile profile normalized",
    p.nickname === "Hacker" && p.coins === 0 && p.gems === 0
    && p.unlocked_map === 10 && p.current_map === 1 && p.max_hearts === 5
    && p.best_level === 10 && p.best_score === 20000 && p.invites_count === 10
    && p.xp === 0 && p.owned_skins.length === 1 && p.achievements.length === 1
    && p.equipped_skin === "neon" && p.group_code === "" && !("coins2" in p)
    && p.equipped_cards.length === 1 && p.cards.shield1 === 5 && !p.cards.fake_card
    && p.invite_claimed.length === 1
    && p.map_progress[1] === 10 && p.map_progress[2] === 0 && !(999 in p.map_progress),
    JSON.stringify({ nick: p.nickname, coins: p.coins, eq: p.equipped_cards }));
}

// 12. Trophy road + leagues ascending, labels match rewards.
{
  const { TROPHY_ROAD, LEAGUES } = await import("../src/lib/tournaments.js");
  const roadOk = TROPHY_ROAD.every((s, i) => (i === 0 || s.at > TROPHY_ROAD[i - 1].at)
    && s.label.includes(s.coins.toLocaleString("en-US")) && (!s.gems || s.label.includes(String(s.gems))));
  const leagueOk = LEAGUES.every((l, i) => i === 0 || l.min > LEAGUES[i - 1].min);
  check("trophy road + leagues ascending", roadOk && leagueOk,
    `${TROPHY_ROAD.length} steps, ${LEAGUES.length} leagues`);
}

// 13. Comeback bonus + guest quick-play names: bounded, monotonic in
// days away, never paid for a live streak / first claim / bad input;
// auto guest nicknames always pass normalizeNick at playable length.
{
  const cbOk = comebackBonus(0, 5) === 0 && comebackBonus(1, 5) === 0
    && comebackBonus(2, 0) === 0 && comebackBonus(Infinity, 5) === 0
    && comebackBonus(2, 1) === 85 && comebackBonus(30, 30) === 240
    && [2, 3, 5, 7, 14].every((g, i, a) => i === 0
      || comebackBonus(g, 7) >= comebackBonus(a[i - 1], 7));
  let seed2 = 7;
  const rand2 = () => { seed2 = (seed2 * 1103515245 + 12345) % 2147483648; return seed2 / 2147483648; };
  let nickOk = true;
  for (let i = 0; i < 500; i++) {
    const n = randomGuestNick(rand2);
    if (n !== normalizeNick(n) || n.length < 2 || n.length > 16) nickOk = false;
  }
  check("comeback bonus + guest nick", cbOk && nickOk,
    `gap2/streak1=${comebackBonus(2, 1)} cap=${comebackBonus(30, 30)}`);
}

// 14. Every translation key referenced in code exists in English
// (literal keys), plus the dynamic key families built from catalogues.
// Parity alone cannot catch a typo'd key used in a component.
{
  const { readdirSync, statSync } = await import("node:fs");
  const { t } = await import("../src/lib/i18n.js");
  const { t2 } = await import("../src/lib/i18n2.js");
  const { t3 } = await import("../src/lib/i18n3.js");
  const { t4 } = await import("../src/lib/i18n4.js");
  const fn = { t, t2, t3, t4, at: (k) => t4("en", k) };
  // Defined-key sets per file (parity check above guarantees en == others).
  // Needed because a few en values legitimately equal their key ("score").
  const defined = {};
  for (const [f, file] of [["t", "i18n.js"], ["t2", "i18n2.js"], ["t3", "i18n3.js"], ["t4", "i18n4.js"]]) {
    const src = readFileSync(new URL(`../src/lib/${file}`, import.meta.url), "utf8");
    defined[f] = new Set([...src.matchAll(/(?:^|[\s{,])"?([a-zA-Z][a-zA-Z0-9_]*)"?:\s*"/gm)].map((m) => m[1]));
  }
  defined.at = defined.t4;
  const exists = (f, k) => defined[f].has(k) && fn[f]("en", k).length > 0;
  const walk = (dir) => readdirSync(dir).flatMap((name) => {
    const path = `${dir}/${name}`;
    if (path.includes("/components/ui")) return [];
    return statSync(path).isDirectory() ? walk(path) : [path];
  });
  const bad = [];
  let refs = 0;
  for (const path of walk(new URL("../src", import.meta.url).pathname)) {
    if (!/\.(jsx?|mjs)$/.test(path) || /i18n\d?\.js$|legalTranslations/.test(path)) continue;
    const src = readFileSync(path, "utf8");
    for (const m of src.matchAll(/\b(t2|t3|t4|t|at)\(\s*(?:lang\w*|getLang\(\)\s*\|\|\s*"en"\s*)?,?\s*"([a-zA-Z][a-zA-Z0-9_]*)"\s*[,)]/g)) {
      refs++;
      if (!exists(m[1], m[2])) bad.push(`${m[1]}:${m[2]}`);
    }
  }
  const { LEAGUES } = await import("../src/lib/tournaments.js");
  const dynamic = [];
  for (const a of ACHIEVEMENTS) dynamic.push(["t2", `ach_${a.id}_title`], ["t2", `ach_${a.id}_desc`]);
  for (const m of MISSIONS) dynamic.push(["t", `mission_${m.id}`], ["t", `missionDesc_${m.id}`]);
  for (let n = 1; n <= 10; n++) dynamic.push(["t2", `lvl${n}Name`], ["t2", `lvl${n}Tag`], ["t3", `mapName${n}`]);
  for (const l of LEAGUES) dynamic.push(["t2", `league_${l.id}`]);
  for (const id of ["daily", "weekly"]) dynamic.push(["t2", `cup_${id}_name`], ["t2", `cup_${id}_tag`]);
  for (const [f, k] of dynamic) if (!exists(f, k)) bad.push(`${f}:${k}`);
  check("referenced i18n keys exist", bad.length === 0,
    bad.length ? [...new Set(bad)].slice(0, 8).join(",") : `${refs} literal + ${dynamic.length} dynamic refs`);
}

// 15. Security regression guards (string-level): OTP cooldown must not
// match translated text; queue stake must be clamped; error boundary
// must not auto-delete local data.
{
  const account = readFileSync(new URL("../src/lib/account.js", import.meta.url), "utf8");
  const tourneys = readFileSync(new URL("../src/lib/tournaments.js", import.meta.url), "utf8");
  const boundary = readFileSync(new URL("../src/components/DefaultCatchBoundary.jsx", import.meta.url), "utf8");
  const guard = readFileSync(new URL("../public/chunk-guard.js", import.meta.url), "utf8");
  check("security regression guards",
    !account.includes('startsWith("Wait")')
    && tourneys.includes("stake: clampStake(c.stake)")
    && boundary.includes("WITHOUT deleting") && boundary.includes("Manual last resort"),
    "otp-cooldown / queue-stake / error-boundary");
  check("chunk guard ignores generic fetch errors", !guard.includes("Failed to fetch"));
  // Login is magic-LINK only (no custom SMTP, template has no {{ .Token }}):
  // no code input may creep back into the UI, and the "no code to type —
  // tap the link" line must stay in both sent-step screens.
  const gate = readFileSync(new URL("../src/components/game/WelcomeGate.jsx", import.meta.url), "utf8");
  const register = readFileSync(new URL("../src/routes/register.jsx", import.meta.url), "utf8");
  const noCodeUi = (src) => !src.includes("one-time-code") && !src.includes("verifyCode")
    && !src.includes("showCode") && !src.includes("gotCode");
  check("magic-link only, no login code field",
    noCodeUi(gate) && noCodeUi(register)
    && gate.includes('t(lang, "wg_noCode")') && register.includes('t2(lang, "noCode")')
    && account.includes("DORMANT — do not wire to any UI yet"),
    "WelcomeGate + register show tap-the-link, verifyCode dormant");
}

// 16. Juice respects settings everywhere (not just GameEngine), and
// Tailwind must not scan the unused ui/ kit into the CSS bundle.
{
  const readSrc = (f) => readFileSync(new URL(`../src/${f}`, import.meta.url), "utf8");
  const gated = ["components/game/Popups.jsx", "components/game/BattleCards.jsx",
    "routes/_app/tournament.jsx", "components/shop/ChestModal.jsx"]
    .every((f) => readSrc(f).includes("motionOk(profile)"));
  const sound = readSrc("lib/sound.js");
  const tw = readFileSync(new URL("../tailwind.config.js", import.meta.url), "utf8");
  check("juice gated by settings + css scan scoped",
    gated && sound.includes("coin:") && tw.includes("./src/components/ui/sonner.jsx") && !tw.includes("./src/**/*"),
    "confetti honours toggle+OS reduced-motion; ui kit excluded from CSS");
}

// 17. Viral share hooks: result/daily share text must always carry the
// emoji grid, the beat-me challenge with the 250-coin gift, and a
// ?ref= link that splitShareLink preserves for the native sheet.
{
  const { resultShareText, dailyShareText, splitShareLink, emojiGrid } =
    await import("../src/lib/share.js");
  const lost = resultShareText({ level: 7, score: 1234, nickname: "Tester", lang: "en" });
  const won = resultShareText({ level: 10, score: 9999, won: true, nickname: "Tester", lang: "en" });
  const daily = dailyShareText({ dateKey: "2026-12-26", level: 5, score: 800, nickname: "Tester", lang: "en" });
  const parts = splitShareLink(lost);
  check("share hooks (grid/challenge/gift/ref)",
    lost.includes(emojiGrid(7, false)) && lost.includes("250") && lost.includes("?ref=Tester")
    && won.includes("👑") && won.includes("250")
    && daily.includes(emojiGrid(5, false)) && daily.includes("?ref=Tester")
    && parts.url.includes("?ref=Tester") && !parts.text.includes("http"),
    "result+won+daily share text");
}

// 18. Accessibility round (v22.4): keyboard play hooks, large-text
// persistence, reduced-motion gates, focus ring, statement page, and
// WCAG contrast ratios for the main text/button colours on dark panels.
{
  const readSrc = (f) => readFileSync(new URL(`../src/${f}`, import.meta.url), "utf8");
  const css = readSrc("index.css");
  const engine = readSrc("components/game/GameEngine.jsx");
  const a11y = readSrc("lib/a11y.js");
  const settings = readSrc("routes/_app/settings.jsx");
  const shell = readSrc("components/layout/AppShell.jsx");
  const legal = readSrc("components/legal/LegalPages.jsx");
  const kbdLevels = ["Level2Stroop", "Level4MissingShape", "Level5StarCatch",
    "Level7OddEmoji", "Level10Boss"].every((f) =>
    readSrc(`components/levels/${f}.jsx`).includes("data-kbd"));
  const primaryLevels = ["Level1Timing", "Level6GreenLight"].every((f) =>
    readSrc(`components/levels/${f}.jsx`).includes("data-kbd-primary"));
  check("a11y: keyboard play + focus + reduced motion",
    kbdLevels && primaryLevels
    && engine.includes("[data-kbd]") && engine.includes("ArrowRight")
    && engine.includes("motionOk(profile)")
    && css.includes(":focus-visible") && css.includes("prefers-reduced-motion")
    && css.includes('html[data-text="large"]')
    && a11y.includes("imp10_large_text") && a11y.includes("prefers-reduced-motion"),
    "digits/arrows/space, double focus ring, OS motion honoured");
  check("a11y: large text + statement linked",
    settings.includes("a11y_largeText") && settings.includes('setPref("large_text"')
    && settings.includes('role="switch"')
    && shell.includes('to="/accessibility"')
    && legal.includes("ACCESSIBILITY STATEMENT")
    && legal.includes("not a claim of legal compliance"),
    "settings toggle persisted; footer+settings link; truthful statement");
  // Contrast: relative-luminance ratios, body text >= 4.5 on dark panels,
  // white button text >= 4.5 on every btn-3d top colour.
  const lum = ([r, g, b]) => [r, g, b].map((c) => {
    c /= 255; return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  }).reduce((acc, c, i) => acc + c * [0.2126, 0.7152, 0.0722][i], 0);
  const hx = (h) => [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16));
  const ratio = (a, b) => {
    const [la, lb] = [lum(a), lum(b)];
    return (Math.max(la, lb) + 0.05) / (Math.min(la, lb) + 0.05);
  };
  const blendWhite = (bg, a) => bg.map((c) => 255 * a + c * (1 - a));
  const panel = hx("5620ae"); // panel-dark lightest top stop over indigo-950 (worst case)
  const bodyOk = ratio(blendWhite(panel, 0.7), panel) >= 4.5
    && ratio(blendWhite(panel, 0.85), panel) >= 4.5;
  const btnTops = [...css.matchAll(/\.btn-(\w+)\{--btn-top:#([0-9a-f]{6})/g)]
    .filter((m) => m[1] !== "gold")
    .map((m) => [m[1], ratio([255, 255, 255], hx(m[2]))]);
  check("a11y: contrast ratios >= 4.5",
    bodyOk && btnTops.length >= 5 && btnTops.every(([, r]) => r >= 4.5),
    `body70=${ratio(blendWhite(panel, 0.7), panel).toFixed(2)} `
    + btnTops.map(([n, r]) => `${n}=${r.toFixed(2)}`).join(" "));
}

// 19. Level 10 boss redesign (v22.5): five multi-skill phases, never a
// second Stroop round. Guards against the old colour-word/decoy boss
// creeping back into code, descriptions, tags or the intro, and pins the
// difficulty floors so no map makes a phase unwinnable.
{
  const readSrc = (f) => readFileSync(new URL(`../src/${f}`, import.meta.url), "utf8");
  const boss = readSrc("components/levels/Level10Boss.jsx");
  const intro = readSrc("components/game/LevelIntro.jsx");
  const data = readSrc("lib/gameData.js");
  const i18n = readSrc("lib/i18n.js");
  const i18n2 = readSrc("lib/i18n2.js");
  const i18n3 = readSrc("lib/i18n3.js");
  const { levelHow } = await import("../src/lib/i18n.js");
  const { t2 } = await import("../src/lib/i18n2.js");
  const { t3 } = await import("../src/lib/i18n3.js");
  const phases = ["TIMING_HITS = 3", "memory-watch", "memory-input",
    "REACTION_GREENS = 5", "REVERSE_ROUNDS = 4", "OVERDRIVE_ROUNDS = 8",
    "bossFailTiming", "bossFailMemory", "bossFailReaction",
    "bossFailReverse", "bossFailOverdrive"]
    .every((x) => boss.includes(x));
  const noStroop = !/STROOP_COLORS|bossInk|bossWord|decoy|l10FailDecoy/.test(boss)
    && !/bossInk|bossWord|"decoy\d"|l10FailDecoy/.test(i18n3)
    && !data.includes("decoys") && !i18n2.includes("28 ✓");
  const floors = boss.includes("clampMin([680, 620, 560, 500, 450][g] - m * 22, map >= 10 ? 310 : 340)")
    && boss.includes("clampMin(1900 - s.step * 135 - m * 35, 800)")
    && boss.includes("clampMin([15, 12, 9.5][i] - m * 0.45, map >= 10 ? 5 : 6)");
  const keyboard = boss.includes("data-kbd") && boss.includes("data-kbd-primary");
  const introOk = intro.includes("boss ? 8 : 5")
    && intro.includes("bossStep${p}") && intro.includes("bossOneMistake");
  const descOk = data.includes("5 phases · timing · memory · reflex · reverse")
    && langs.every((l) => levelHow(l, 10).includes("5")
      && t2(l, "lvl10Tag").includes("5")
      && [1, 2, 3, 4, 5].every((p) => t3(l, `bossStep${p}`).length > 3)
      && t3(l, "bossOneMistake").length > 3);
  check("boss: 5 phases, no Stroop, intro+tags x10",
    phases && noStroop && floors && keyboard && introOk && descOk && !i18n.includes("decoy buttons"),
    `phases=${phases} noStroop=${noStroop} floors=${floors} kbd=${keyboard} intro=${introOk} desc=${descOk}`);
}

// 20. Nickname change (v23.1): first free, then 5 gems; validation +
// profanity/reserved filtering without Scunthorpe false positives;
// local rename moves the record (id/progress/count preserved, clash
// refused); Settings confirm dialog shows the cost; SQL enforces the
// same price server-side behind the unique nickname index.
{
  const { validateNickname, nicknameChangeCost, NICKNAME_CHANGE_COST_GEMS } =
    await import("../src/lib/gameLogic.js");
  const valid = ["NeonFox_7", "ClassicFox", "Scunthorpe", "Peacock", "Müller"]
    .every((n) => validateNickname(n).ok);
  const invalid = [["a", "short"], ["12345678901234567", "long"],
    ["bad<name", "chars"], ["___", "chars"], ["f.u.c.k", "profanity"],
    ["sh1t", "profanity"], ["xXfuckXx", "profanity"], ["Admin", "reserved"],
    ["admin123", "reserved"], ["Trap Town 10", "reserved"]]
    .every(([n, reason]) => validateNickname(n).reason === reason);
  check("nickname validation + profanity/reserved",
    valid && invalid, `valid=${valid} invalid=${invalid}`);
  check("nickname change cost: first free, then 5 gems",
    NICKNAME_CHANGE_COST_GEMS === 5
    && nicknameChangeCost({}) === 0
    && nicknameChangeCost({ nickname_changes: 0 }) === 0
    && nicknameChangeCost({ nickname_changes: 1 }) === 5
    && nicknameChangeCost({ nickname_changes: 9 }) === 5
    && nicknameChangeCost({ nickname_changes: "x" }) === 0
    && nicknameChangeCost(null) === 0);
  // Local rename against a stubbed localStorage.
  const store = new Map();
  globalThis.window = { localStorage: {
    getItem: (k) => (store.has(k) ? store.get(k) : null),
    setItem: (k, v) => store.set(k, String(v)),
    removeItem: (k) => store.delete(k),
  } };
  const { createProfile, findProfile, renameProfileRecord, normalizeProfile } =
    await import("../src/lib/profileApi.js");
  const mine = await createProfile("OldFox", "");
  await createProfile("TakenFox", "");
  const renamed = await renameProfileRecord(mine.id, "NewFox",
    { ...mine, nickname: "NewFox", nickname_changes: 1, gems: 7 });
  const clash = await renameProfileRecord(mine.id, "takenfox",
    { ...renamed, nickname: "takenfox", nickname_changes: 2, gems: 2 });
  const oldGone = await findProfile("OldFox");
  const newFound = await findProfile("newfox");
  check("local nickname rename moves record, clash refused",
    renamed?.nickname === "NewFox" && renamed.id === mine.id
    && renamed.nickname_changes === 1 && renamed.gems === 7
    && clash === null && oldGone === null
    && newFound?.id === mine.id
    && normalizeProfile({ nickname: "Xy", nickname_changes: -3 }).nickname_changes === 0
    && normalizeProfile({ nickname: "Xy", nickname_changes: 2.9 }).nickname_changes === 2,
    `renamed=${renamed?.nickname} clash=${clash}`);
  delete globalThis.window;
  const readSrc = (f) => readFileSync(new URL(`../src/${f}`, import.meta.url), "utf8");
  const settings = readSrc("routes/_app/settings.jsx");
  const ctx = readSrc("lib/ProfileContext.jsx");
  const sql = readFileSync(new URL("../supabase-nickname-change-v23.sql", import.meta.url), "utf8");
  check("nickname change wired: settings dialog + cloud-first + SQL price",
    settings.includes("changeNickname") && settings.includes('role="alertdialog"')
    && settings.includes("nickc_costGemsLine") && settings.includes("nickc_costFreeLine")
    && ctx.includes("nicknameTaken(clean)") && ctx.includes("upsertCloudProfile(user, next)")
    && ctx.includes("renameProfileRecord(cur.id, clean, next)")
    && ctx.includes("fresh.nickname_changes = cur.nickname_changes")
    && sql.includes("profiles_nickname_lower_unique")
    && sql.includes("nickname_taken") && sql.includes("nickname change cost not paid")
    && sql.includes("old_changes >= 1 then 5 else 0"),
    "dialog cost lines; RPC+index uniqueness; trigger enforces 0/5 gems");
}

// 21. First run (v23.2): coach tips 1-3, first-win celebration, next goal —
// string parity in all 10 languages + wiring guards so a refactor cannot
// silently drop the tutorial or re-celebrate every win.
{
  const { FIRST_RUN_STRINGS, fr, isFirstRunProfile } = await import("../src/lib/firstRun.js");
  const enKeys = Object.keys(FIRST_RUN_STRINGS.en).sort();
  const placeholders = (s) => [...s.matchAll(/\{(\w+)\}/g)].map((m) => m[1]).sort().join(",");
  const bad = langs.filter((l) => {
    const d = FIRST_RUN_STRINGS[l];
    return !d || Object.keys(d).sort().join() !== enKeys.join()
      || enKeys.some((k) => !d[k] || placeholders(d[k]) !== placeholders(FIRST_RUN_STRINGS.en[k]));
  });
  check("first-run strings parity x10", bad.length === 0 && enKeys.length === 12,
    bad.join(",") || `${enKeys.length} keys x10 langs`);
  check("first-run detection: only zero finished runs",
    isFirstRunProfile({ games_played: 0 }) && isFirstRunProfile({})
    && !isFirstRunProfile({ games_played: 1 }) && !isFirstRunProfile(null)
    && fr("he", "firstWinSub", { n: 2 }).includes("2")
    && fr("xx", "coach") === FIRST_RUN_STRINGS.en.coach);
  const readSrc = (f) => readFileSync(new URL(`../src/${f}`, import.meta.url), "utf8");
  const engine = readSrc("components/game/GameEngine.jsx");
  const intro = readSrc("components/game/LevelIntro.jsx");
  check("first-run wired: tips 1-3, one-time celebration, next goals",
    engine.includes("isFirstRunProfile(profile)")
    && engine.includes("levelsPassed === 0 && !hasCelebratedFirstWin()")
    && engine.includes("markFirstWinCelebrated()")
    && engine.includes("firstRun={firstRun}")
    && intro.includes("celebrateFirstWin") && intro.includes("`tip${level}`")
    && intro.includes("`goal${level}`")
    && readSrc("components/levels/Level1Timing.jsx").includes('"tip1"')
    && readSrc("components/levels/Level2Stroop.jsx").includes('"tip2"')
    && readSrc("components/levels/Level3Memory.jsx").includes('"tip3"')
    && readSrc("components/game/FailScreen.jsx").includes('"failGoal"')
    && readSrc("components/game/EndScreen.jsx").includes('"endGoal"'),
    "engine snapshot + device flag; intro/fail/end goals");
}


// 20. Honest social proof + invite clarity: boards must disclose how
// many rows are real vs labeled BOTs (bots alone must never look like a
// populated real board), empty group/tournament states carry an invite
// CTA, invite steps + guest warning are shown before sharing, and
// group/tournament invite links carry ?ref= so registration credits.
{
  const readSrc = (f) => readFileSync(new URL(`../src/${f}`, import.meta.url), "utf8");
  const board = readSrc("routes/_app/leaderboard.jsx");
  const tourney = readSrc("routes/_app/tournament.jsx");
  const friends = readSrc("routes/_app/friends.jsx");
  const popups = readSrc("components/game/Popups.jsx");
  const settings = readSrc("routes/_app/settings.jsx");
  const social = readSrc("lib/social.js");
  const i18n4 = readSrc("lib/i18n4.js");
  check("honest boards: real vs labeled BOT counts + no-real invite",
    board.includes('"social_realBots"') && board.includes('"social_noReal"')
    && board.includes("realShown === 0") && board.includes("<InvitePopup")
    && tourney.includes('"social_realBots"') && tourney.includes("boardReal === 0"),
    "leaderboard + weekly board disclose bot rows");
  check("empty states invite CTA: cup, waiting, group, queue",
    tourney.includes('"tourney_emptyHint"') && tourney.includes("entries.length === 0")
    && friends.includes('"group_noGroupHint"') && friends.includes('"group_soloHint"')
    && friends.includes("members.length <= 1") && friends.includes('"social_inviteCta"'),
    "no dead-end empty states");
  check("invite clarity: steps + guest warning before sharing",
    popups.includes('"invite_steps"') && popups.includes('"invite_registerFirst"')
    && popups.includes("isRegistered(profile)")
    && settings.includes('"invite_registerFirst"'),
    "250-coin/count rules + registered-only, shown upfront");
  check("invite links carry ref: tournament + group",
    tourney.includes("?ref=${encodeURIComponent(profile.nickname)}")
    && social.includes("&ref=${encodeURIComponent(nickname)}")
    && friends.includes("groupLink(group, profile"),
    "registration credits the inviter from cup/group invites");
  check("home tournament card discloses labeled BOT slots x10",
    (i18n4.match(/tourn_cardDesc:/g) || []).length === 10
    && (i18n4.match(/BOT/g) || []).length >= 10,
    "no 'real players only' implication on home card");
}

// 22. Final QA (v24): every route file exists + every link target is a
// real route, no empty i18n strings, no white text on pale solids /
// pale gradient tops, and the horizontal-overflow guards stay in place.
{
  const readSrc = (f) => readFileSync(new URL(`../src/${f}`, import.meta.url), "utf8");
  const walk = (dir) => readdirSync(new URL(`../src/${dir}`, import.meta.url), { withFileTypes: true })
    .flatMap((e) => e.isDirectory() ? walk(`${dir}/${e.name}`) : [`${dir}/${e.name}`]);
  const routeFiles = [...walk("routes")].filter((f) => f.endsWith(".jsx"));
  const routes = new Set(routeFiles.map((f) => {
    const r = f.replace(/^routes\//, "").replace(/\.jsx$/, "").replace(/^_app\//, "").replace(/^_app$/, "").replace(/^index$/, "");
    return "/" + r;
  }).map((r) => r === "/__root" ? "/" : r));
  routes.delete("/_app");
  const jsx = [...walk("routes"), ...walk("components")]
    .filter((f) => f.endsWith(".jsx") && !f.includes("/ui/"))
    .map((f) => [f, readSrc(f)]);
  const badLinks = [];
  for (const [f, src] of jsx) {
    for (const m of src.matchAll(/(?:to=|href=|navigate\(\{\s*to:)\s*["'](#[^"']*|\/[^"']*)["']/g)) {
      const target = (m[1].startsWith("#") ? m[1].slice(1) : m[1]).split("?")[0] || "/";
      if (!routes.has(target)) badLinks.push(`${f}->${target}`);
    }
  }
  check("routes: all link targets exist", badLinks.length === 0 && routes.size >= 18,
    badLinks.length ? badLinks.slice(0, 5).join(", ") : `${routes.size} routes, all targets valid`);
  // No empty / key-as-value strings in any language file.
  let emptyStrings = 0;
  for (const file of ["i18n.js", "i18n2.js", "i18n3.js", "i18n4.js"]) {
    for (const m of readSrc(`lib/${file}`).matchAll(/(?:^|[\s{,])"?([a-zA-Z][a-zA-Z0-9_]*)"?:\s*"((?:[^"\\]|\\.)*)"/gm)) {
      if (!m[2].trim()) emptyStrings++;
    }
  }
  check("strings: no empty i18n values", emptyStrings === 0, "10 langs x 4 files");
  // White-on-pale regressions found in the v24 sweep must not return.
  const paleWhite = [
    "from-amber-300 to-pink-500 text-white", "bg-fuchsia-500 text-white",
    "bg-rose-500 py-3", "bg-sky-500 px-1 text-xs font-black text-white",
    "bg-emerald-500 px-2 py-px", "#fbbf24,#db2777", "#38bdf8,#2563eb",
    'c.name === "YELLOW" || c.name === "GREEN"',
  ];
  const paleHits = jsx.flatMap(([f, src]) => paleWhite.filter((x) => src.includes(x)).map((x) => `${f}:${x}`));
  check("contrast: no white-on-pale regressions", paleHits.length === 0,
    paleHits.length ? paleHits.slice(0, 4).join(", ") : "dark ink / darker solids");
  const css = readSrc("index.css");
  const shell = readSrc("components/layout/AppShell.jsx");
  check("overflow: clip + min-w-0 guards present",
    css.includes("overflow-x:clip") && css.includes(".btn-3d{min-width:0")
    && shell.includes("min-w-0 flex-1")
    && shell.includes("grid-cols-[minmax(0,1fr)_auto]")
    && readSrc("components/game/BattleCards.jsx").includes("overflow-hidden"),
    "body clip, top-bar grid + nav shrink, pack rays clipped");
}


// 23. PWA / offline / share image (v24 extra): install card explains
// itself + iOS steps + snooze, offline banner is global (incl. /play)
// with a back-online note, and the social share image is a real
// 1200x630 card — not the square app icon.
{
  const readSrc = (f) => readFileSync(new URL(`../src/${f}`, import.meta.url), "utf8");
  const pwa = readSrc("components/game/PwaPrompt.jsx");
  const main = readSrc("main.jsx");
  const root = readSrc("routes/__root.jsx");
  const home = readSrc("routes/_app/index.jsx");
  const shell = readSrc("components/layout/AppShell.jsx");
  const count = (re) => (pwa.match(re) || []).length;
  check("pwa: install card benefit/ios/snooze in 10 langs",
    ["benefit", "ios", "notNow", "installed", "offlineDetail", "backOnline"]
      .every((k) => count(new RegExp(`^\\s*${k}:`, "gm")) === 10)
    && pwa.includes("SNOOZE_MS") && pwa.includes("appinstalled")
    && pwa.includes("display-mode: standalone"),
    "explains free/no-store/full-screen, iOS steps, 14-day snooze");
  check("pwa: early capture + home card, no bare button",
    main.includes("__ttInstallEvt") && home.includes("<InstallPrompt eligible=")
    && !home.includes("installEvt"),
    "beforeinstallprompt captured in main.jsx before home mounts");
  check("offline: global banner incl. /play + back-online",
    root.includes("<OfflineBanner />") && !shell.includes('t2(lang, "offline")')
    && pwa.includes("wasOffline") && pwa.includes('aria-live="polite"'),
    "one banner in __root, saved-progress detail, reconnect note");
  const png = readFileSync(new URL("../public/share-1200x630.png", import.meta.url));
  const w = png.readUInt32BE(16), h = png.readUInt32BE(20);
  check("share image: 1200x630 png + large-card meta",
    png.subarray(1, 4).toString() === "PNG" && w === 1200 && h === 630
    && html.includes("share-1200x630.png") && html.includes("summary_large_image")
    && html.includes('og:image:width" content="1200"') && html.includes("og:image:alt"),
    `${w}x${h}, og+twitter point at the card, not icon-512`);
  const manifest = JSON.parse(readFileSync(new URL("../public/manifest.webmanifest", import.meta.url), "utf8"));
  check("manifest: id/categories/shortcuts/icons",
    manifest.id === "./" && manifest.categories?.includes("games")
    && manifest.shortcuts?.length === 2
    && manifest.shortcuts.every((x) => x.url.startsWith("./#/"))
    && manifest.icons.some((i) => i.sizes === "512x512" && i.purpose === "maskable"),
    "stable id, Play/Tournament shortcuts, maskable icon kept");
}


// 24. Top bar RTL (he/ar screenshot): physical ml/pl/pr pushed the
// profile off the inline-start edge, clipping the avatar and truncating
// the map label away. Logical start/end only, currencies wrap to their
// own row on mobile, map chip can never truncate, avatar opens a
// selectable skin picker inside the viewport.
{
  const readSrc = (f) => readFileSync(new URL(`../src/${f}`, import.meta.url), "utf8");
  const shell = readSrc("components/layout/AppShell.jsx");
  const topBar = shell.slice(shell.indexOf("{/* Top bar"), shell.indexOf("</header>"));
  check("top bar: logical RTL layout, no physical push",
    topBar.length > 0
    && !/ml-auto|mr-auto|\bpl-|\bpr-|-right-|-left-/.test(topBar)
    && topBar.includes("grid-cols-[minmax(0,1fr)_auto]")
    && topBar.includes("col-span-2") && topBar.includes("ps-1")
    && topBar.includes("-end-1.5"),
    "grid + wrap row, ps/pe/-end, no ml-auto/pl/pr/-right");
  check("top bar: map label always visible",
    topBar.includes("shrink-0 whitespace-nowrap")
    && topBar.includes('t2(lang, "mapN"'),
    "map chip shrink-0 nowrap; league text truncates instead");
  check("top bar: avatar skin picker selectable + in viewport",
    topBar.includes("aria-expanded={skinOpen}")
    && topBar.includes('role="dialog"')
    && topBar.includes("SKINS.map") && topBar.includes("equip(skin)")
    && topBar.includes("start-0") && topBar.includes("calc(100vw-20px)")
    && topBar.includes('to="/shop"'),
    "avatar button, owned skins equip, locked go to shop, width capped");
}

// 25. Private country aggregate: only a 2-letter code is ever stored,
// the geo lookup asks ipwho.is for just that field, failures fall back
// to timezone/language or unknown (never throw), the SQL keeps stats
// owner-only with a countries breakdown, and the privacy page tells
// the truth about it in all 10 languages.
{
  const readRoot = (f) => readFileSync(new URL(`../${f}`, import.meta.url), "utf8");
  check("country: normalize accepts only alpha-2",
    normalizeCountryCode("il") === "IL" && normalizeCountryCode(" US ") === "US"
    && normalizeCountryCode("ISR") === null && normalizeCountryCode("1L") === null
    && normalizeCountryCode("") === null && normalizeCountryCode(null) === null
    && normalizeCountryCode(12) === null,
    "il->IL, ISR/1L/empty/null rejected");
  check("country: timezone/language fallback hints",
    countryFromTimezone("Asia/Jerusalem") === "IL"
    && countryFromTimezone("America/New_York") === "US"
    && countryFromTimezone("Mars/Olympus") === null
    && countryFromLanguage("he-IL") === "IL"
    && countryFromLanguage("en") === null
    && countryFromLanguage("es-419") === null,
    "tz first, language region second, bare language unknown");
  let askedUrl = "";
  const okFetch = async (url) => {
    askedUrl = url;
    return { ok: true, json: async () => ({ success: true, country_code: "fr", ip: "203.0.113.9" }) };
  };
  const fromApi = await detectCountryCode({ fetchImpl: okFetch, timeZone: "Asia/Jerusalem", language: "he-IL" });
  check("country: geo API returns only the code, minimal fields",
    fromApi === "FR" && askedUrl === GEO_URL
    && GEO_URL.includes("fields=success,country_code"),
    `asked ${askedUrl}, kept ${fromApi} (IP echo dropped)`);
  const boom = async () => { throw new Error("offline"); };
  const fromTz = await detectCountryCode({ fetchImpl: boom, timeZone: "Europe/Berlin", language: "en" });
  const fromLang = await detectCountryCode({ fetchImpl: boom, timeZone: "Mars/Olympus", language: "pt-BR" });
  const unknown = await detectCountryCode({ fetchImpl: boom, timeZone: "Mars/Olympus", language: "en" });
  const apiFail = await detectCountryCode({
    fetchImpl: async () => ({ ok: true, json: async () => ({ success: false, country_code: "IL" }) }),
    timeZone: "Europe/Paris", language: "en",
  });
  check("country: lookup failure falls back silent, never throws",
    fromTz === "DE" && fromLang === "BR" && unknown === null && apiFail === "FR",
    `tz=${fromTz} lang=${fromLang} unknown=${unknown} apiFail=${apiFail}`);
  const shell = readRoot("src/components/layout/AppShell.jsx");
  check("country: visit insert stores code + visitor hash, plain fallback",
    shell.includes("detectCountryCode()")
    && shell.includes("visitorHash()")
    && shell.includes("visitPayloads(country, hash)")
    && shell.includes("insert(payload)")
    && !shell.includes("imp10_device_id")
    && !/insert\(\{[^}]*\bip\b/.test(shell)
    && html.includes("connect-src") && html.includes("https://ipwho.is"),
    "country_code+visitor_hash, retry plainer pre-migration, no raw id/IP, CSP allows geo");
  const sql = readRoot("supabase-country.sql");
  check("country: SQL columns, constraints, guard, owner breakdown",
    sql.includes("add column if not exists country_code")
    && sql.includes("add column if not exists visitor_hash")
    && sql.includes("page_views_country_code_check")
    && sql.includes("page_views_visitor_hash_check")
    && sql.includes("^[A-Z]{2}$")
    && sql.includes("^[0-9a-f]{64}$")
    && sql.includes("new.visitor_hash")
    && sql.includes("get_country_stats")
    && sql.includes("countries jsonb")
    && (sql.match(/revoke all on function public\.get_/g) || []).length === 2
    && !/create policy[^;]*for select/i.test(sql),
    "alpha-2 + sha256 checks, normalized guard, stats revoked from players");
  // All three stats SQL files must agree on the function shape, so
  // re-running an older file can never downgrade owner stats.
  const statsShapes = ["supabase-country.sql", "supabase-stats.sql", "supabase-grants-fix.sql"]
    .map((f) => readRoot(f));
  check("stats: registered/total/unique/countries in all SQL files",
    statsShapes.every((f) =>
      f.includes("returns table (registered bigint, total_visits bigint,")
      && f.includes("unique_visitors bigint, countries jsonb)")
      && f.includes("count(distinct visitor_hash)")
      && f.includes("'unique_visitors', c.unique_visitors")
      && f.includes("drop function if exists public.get_game_stats();")
      && f.includes("drop function if exists public.get_country_stats();")
      && !f.includes("registered_players")),
    "get_game_stats + get_country_stats identical shape everywhere");
  const legal = readRoot("src/components/legal/LegalPages.jsx");
  const privacyLangs = langs.slice(2).filter((l) =>
    JSON.stringify(LEGAL_TRANSLATIONS[l].privacy).includes("ipwho.is"));
  const hashLangs = langs.slice(2).filter((l) =>
    JSON.stringify(LEGAL_TRANSLATIONS[l].privacy).includes("SHA-256"));
  check("country: privacy truthful in all 10 languages",
    (legal.match(/ipwho\.is/g) || []).length >= 3
    && privacyLangs.length === 8
    && hashLangs.length === 8
    && (legal.match(/SHA-256/g) || []).length >= 2
    && legal.includes("never your IP address")
    && legal.includes("raw id never leaves your browser")
    && !legal.includes("simple anonymous visit counter"),
    `en+he in LegalPages, summaries ${privacyLangs.join(",")}, SHA-256 in ${hashLangs.length}/8 summaries`);
  // Unique visitors: stable per device, domain-separated from the
  // referral hash, null (never a shared fake id) without storage or
  // WebCrypto, and payloads degrade richest-first pre-migration.
  const fakeStorage = () => {
    const m = new Map();
    return { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => m.set(k, v), _map: m };
  };
  const storeA = fakeStorage();
  const hashA1 = await visitorHash({ storage: storeA });
  const hashA2 = await visitorHash({ storage: storeA });
  const rawId = [...storeA._map.values()][0];
  const referralHash = await sha256Hex(`trap-town-10:${rawId}`);
  const hashB = await visitorHash({ storage: fakeStorage() });
  check("visitor: hashed device id stable, separated, no raw id",
    normalizeVisitorHash(hashA1) === hashA1
    && hashA1 === hashA2 && hashA1 !== hashB
    && hashA1 !== referralHash
    && !hashA1.includes(rawId)
    && normalizeVisitorHash("xyz") === null
    && normalizeVisitorHash(hashA1.toUpperCase()) === hashA1,
    "same device same hash, referral hash unlinkable, sha256 hex only");
  check("visitor: no storage / no WebCrypto -> null, never shared id",
    (await visitorHash({ storage: null })) === null
    && (await visitorHash({ storage: fakeStorage(), cryptoImpl: {} })) === null,
    "unknown-unique instead of collapsing all such browsers into one");
  const full = visitPayloads("IL", hashA1);
  check("visitor: payloads degrade richest-first",
    JSON.stringify(full) === JSON.stringify([
      { country_code: "IL", visitor_hash: hashA1 },
      { country_code: "IL" }, { visitor_hash: hashA1 }, {}])
    && JSON.stringify(visitPayloads(null, null)) === "[{}]"
    && JSON.stringify(visitPayloads("ISR", "nope")) === "[{}]",
    "full -> country -> visitor -> plain; malformed fields dropped");
}

// 26. Level 8 Secret Number + Level 9 no-reveal: the old Higher/Lower
// auto-filled the middle guess (mashing GUESS always won) and its fail
// text printed the secret. Now: 3 rounds x 5 shuffled options, exactly
// 2 clues, neither clue alone identifies the secret (2-4 matches), both
// together match exactly one, one wrong tap = death, fail text never
// names the secret, paid hint eliminates one decoy only. Level 9 typing
// must stay oracle-free: no {rev} anywhere, no per-letter feedback.
{
  const { makeSecretRounds, SECRET_ROUNDS, SECRET_OPTIONS } =
    await import("../src/lib/secretNumber.js");
  const { t3 } = await import("../src/lib/i18n3.js");
  const { LEVEL_META } = await import("../src/lib/gameData.js");
  let roundsOk = true;
  const positions = [0, 0, 0, 0, 0];
  const clueKeys = new Set();
  for (let map = 1; map <= 10; map++) {
    for (let seed = 0; seed < 200; seed++) {
      const rounds = makeSecretRounds(makeRng(`audit-l8-${map}-${seed}`), map);
      if (rounds.length !== SECRET_ROUNDS) roundsOk = false;
      for (const r of rounds) {
        clueKeys.add(r.clues[0].key); clueKeys.add(r.clues[1].key);
        const unique = new Set(r.options).size === SECRET_OPTIONS;
        const m1 = r.options.filter(r.clues[0].test).length;
        const m2 = r.options.filter(r.clues[1].test).length;
        const both = r.options.filter((n) => r.clues[0].test(n) && r.clues[1].test(n));
        if (!unique || r.clues.length !== 2 || r.clues[0].fam === r.clues[1].fam
          || m1 < 2 || m1 > 4 || m2 < 2 || m2 > 4
          || both.length !== 1 || both[0] !== r.secret
          || !r.options.includes(r.secret)) roundsOk = false;
        positions[r.options.indexOf(r.secret)]++;
      }
    }
  }
  const totalRounds = 10 * 200 * SECRET_ROUNDS;
  const posOk = positions.every((c) => c / totalRounds > 0.15 && c / totalRounds < 0.25);
  check("L8: 3x5 shuffled, 2 clues, unique solution, no single-clue tell",
    roundsOk && posOk && SECRET_ROUNDS === 3 && SECRET_OPTIONS === 5,
    `6000 rounds simulated, secret position ${positions.map((c) => Math.round(100 * c / totalRounds) + "%").join("/")}`);
  check("L8: clue keys translated x10, hint enabled in meta",
    [...clueKeys].every((k) => langs.every((l) => t3(l, k).length > 2 && t3(l, k) !== k))
    && LEVEL_META[7].hint === true && LEVEL_META[7].name === "Secret Number",
    [...clueKeys].join(","));
  const readSrc = (f) => readFileSync(new URL(`../src/${f}`, import.meta.url), "utf8");
  const l8 = readSrc("components/levels/Level8SecretNumber.jsx");
  const i18n3 = readSrc("lib/i18n3.js");
  const failStrings = [...i18n3.matchAll(/"l8Fail(?:Wrong|Time)":\s*"((?:[^"\\]|\\.)*)"/g)]
    .map((m) => m[1]);
  check("L8: wrong=death, fail never reveals, no guess-mashing surface",
    l8.includes('finish(false, t3(lang, "l8FailWrong"))')
    && l8.includes('finish(false, t3(lang, "l8FailTime"))')
    && l8.includes("lockRef") && l8.includes("data-kbd")
    && !/type="range"|type="number"|setValue|secretHigher|heatClose/.test(l8)
    && failStrings.length === 20
    && failStrings.every((s) => !s.includes("{n}") && !s.includes("{secret}"))
    && !i18n3.includes('"l8Fail":') && !i18n3.includes('"secretHigher"'),
    `fail strings x${failStrings.length} carry no secret placeholder`);
  const l9 = readSrc("components/levels/Level9Backwards.jsx");
  const l9FailStrings = [...i18n3.matchAll(/"l9Fail(?:Wrong|Time)":\s*"((?:[^"\\]|\\.)*)"/g)]
    .map((m) => m[1]);
  check("L9: typing reveals nothing (no {rev}, no letter oracle)",
    !l9.includes("{rev}") && l9FailStrings.length === 20
    && l9FailStrings.every((s) => !s.includes("{rev}"))
    && l9.includes('autoComplete="off"') && l9.includes('autoCorrect="off"')
    && l9.includes("spellCheck={false}")
    && !/reversed\[i\]|startsWith\(clean|includes\(clean/.test(l9),
    "fail names only the shown word; hint = first letter only");
}

// 27. Battle cards are consumable: one use per copy. Starting a run
// spends one copy of every equipped card, a card spent to zero leaves
// the inventory and unequips, unequipped cards are never touched, and
// the spend goes through patch() so UI + localStorage + cloud sync all
// carry it. Copies are uses, not power: the effect is flat.
{
  const { consumeEquippedCards, addCardCopies, cardEffects, MAX_CARD_COPIES } =
    await import("../src/lib/cards.js");
  const { normalizeProfile } = await import("../src/lib/profileApi.js");
  // heart1 x1 + coin1 x3 equipped (coin1 duplicated in the deck, plus a
  // fake id); shield1 x2 owned but NOT equipped.
  let prof = { cards: { heart1: 1, coin1: 3, shield1: 2 },
    equipped_cards: ["heart1", "coin1", "coin1", "fake_card"] };
  const run1 = consumeEquippedCards(prof);
  check("cards: run spends 1 copy each, zero unequips, unequipped untouched",
    JSON.stringify(run1.consumed) === JSON.stringify(["heart1", "coin1"])
    && !("heart1" in run1.cards) && run1.cards.coin1 === 2 && run1.cards.shield1 === 2
    && JSON.stringify(run1.equipped_cards) === JSON.stringify(["coin1"]),
    `consumed=${run1.consumed} cards=${JSON.stringify(run1.cards)} deck=${run1.equipped_cards}`);
  // Remaining copies keep the card equipped and spend one per run until
  // zero, then further runs spend nothing and never go negative.
  prof = { cards: run1.cards, equipped_cards: run1.equipped_cards };
  const run2 = consumeEquippedCards(prof);
  const run3 = consumeEquippedCards({ cards: run2.cards, equipped_cards: run2.equipped_cards });
  const run4 = consumeEquippedCards({ cards: run3.cards, equipped_cards: run3.equipped_cards });
  check("cards: copies drain one per run to zero, then no-op",
    run2.cards.coin1 === 1 && run2.equipped_cards.length === 1
    && !("coin1" in run3.cards) && run3.equipped_cards.length === 0
    && run4.consumed.length === 0 && run4.cards.shield1 === 2
    && consumeEquippedCards(null).consumed.length === 0
    && consumeEquippedCards({ cards: { heart1: 0 }, equipped_cards: ["heart1"] }).consumed.length === 0,
    `run2 coin1=${run2.cards.coin1} run3 deck=${run3.equipped_cards.length} run4 spent=${run4.consumed.length}`);
  // Flat effect regardless of copies held; no copies = no effect.
  const fx1 = cardEffects({ cards: { heart1: 1, coin1: 1 }, equipped_cards: ["heart1", "coin1"] });
  const fx5 = cardEffects({ cards: { heart1: 5, coin1: 5 }, equipped_cards: ["heart1", "coin1"] });
  const fx0 = cardEffects({ cards: {}, equipped_cards: ["heart1", "coin1"] });
  check("cards: effect flat per copy, zero copies grant nothing",
    fx1.hearts === 1 && fx1.coinMult === 1.25
    && JSON.stringify(fx1) === JSON.stringify(fx5)
    && fx0.hearts === 0 && fx0.coinMult === 1,
    `fx1=${JSON.stringify(fx1)} fx0 hearts=${fx0.hearts}`);
  // Pack duplicates add copies up to the cap; overflow refunds coins.
  const packed = addCardCopies({ heart1: MAX_CARD_COPIES, coin1: 4 },
    ["heart1", "coin1", "coin1", "fake_card"]);
  check("cards: pack copies cap at MAX, overflow refunds",
    MAX_CARD_COPIES === 5 && packed.cards.heart1 === 5 && packed.cards.coin1 === 5
    && packed.refund === 40 + 40 && !("fake_card" in packed.cards),
    `cards=${JSON.stringify(packed.cards)} refund=${packed.refund}`);
  // A spent-to-zero card also normalizes out of a restored/cloud profile.
  const restored = normalizeProfile({ nickname: "SpentFox",
    cards: { heart1: 0, coin1: 2 }, equipped_cards: ["heart1", "coin1"] });
  check("cards: zero-copy card unequips on profile normalize",
    !("heart1" in restored.cards)
    && JSON.stringify(restored.equipped_cards) === JSON.stringify(["coin1"]));
  // Wiring: GameEngine snapshots fx, spends exactly once per runId
  // (mount + Play Again), Play Again re-snapshots from the remaining
  // inventory; ProfileContext spends through patch() (UI/local/cloud).
  const readSrc = (f) => readFileSync(new URL(`../src/${f}`, import.meta.url), "utf8");
  const engine = readSrc("components/game/GameEngine.jsx");
  const ctx = readSrc("lib/ProfileContext.jsx");
  const battle = readSrc("components/game/BattleCards.jsx");
  check("cards: spend wired once per run, snapshot fx, patch syncs cloud",
    engine.includes("useState(() => cardEffects(profile))")
    && engine.includes("cardsSpentForRun.current === runId")
    && engine.includes("consumeEquippedCardsForRun()")
    && engine.includes("const nextFx = cardEffects(profile)")
    && engine.includes('"cards_usedToast"')
    && ctx.includes("consumeEquippedCards(cur)")
    && ctx.includes("patch({ cards: result.cards, equipped_cards: result.equipped_cards })")
    && ctx.includes("upsertCloudProfile(user, latest)")
    && battle.includes("addCardCopies(owned, ids)")
    && battle.includes("count={owned[equipped[i]]}")
    && !battle.includes("level={"),
    "snapshot+guard in engine; patch->state/localStorage/debounced cloud; count UI");
  const { t } = await import("../src/lib/i18n.js");
  const { t4 } = await import("../src/lib/i18n4.js");
  check("cards: copy wording truthful en+he, toast x10",
    t("en", "cards_tapEquipNote").includes("each copy = 1 run")
    && t("he", "cards_tapEquipNote").includes("כל עותק = משחק אחד")
    && t4("en", "cards_how").includes("used up after 1 run")
    && t4("he", "cards_how").includes("נגמר אחרי משחק אחד")
    && langs.every((l) => t4(l, "cards_usedToast").includes("{cards}")),
    "no 'level up' / 'every run' promise left in card UI text");
}

// 50-player live-raffle banner: honest in every language (50 goal,
// in-game prizes only, no real money), wired on home, no fake count.
{
  const { t4 } = await import("../src/lib/i18n4.js");
  const home = readFileSync(new URL("../src/routes/_app/index.jsx", import.meta.url), "utf8");
  const banner = readFileSync(new URL("../src/components/home/RaffleBanner.jsx", import.meta.url), "utf8");
  check("raffle banner: 50 goal + in-game-only x10, wired, no fake count",
    langs.every((l) => t4(l, "raffle_title").includes("50")
      && t4(l, "raffle_body").includes("50")
      && t4(l, "raffle_note").length > 10
      && t4(l, "raffle_cta").length > 3
      && t4(l, "raffle_ctaIn").length > 3)
    && t4("en", "raffle_note").includes("no real money")
    && t4("he", "raffle_note").includes("בלי כסף אמיתי")
    && home.includes("<RaffleBanner registered={registered} />")
    && banner.includes('to="/register"')
    && !/get_game_stats|registered_count|playerCount/.test(banner),
    "title/body/note/cta x10; guest CTA -> /register; stats RPC is owner-only so no count shown");
}


// v27 fast lane: adaptive intros, guest-first gate, drip-fed tour,
// no pre-first-run popups, daily creates a profile, retry above stats.
{
  const { introSeconds } = await import("../src/lib/firstRun.js");
  const cases = [
    [{ level: 1, firstRun: true }, 6],
    [{ level: 1, firstRun: true, attempt: 1 }, 1.6],
    [{ level: 2, celebrateFirstWin: true }, 6],
    [{ level: 5, bestLevel: 0 }, 5],
    [{ level: 5, bestLevel: 7 }, 2.2],
    [{ level: 5, bestLevel: 7, attempt: 1 }, 1.6],
    [{ level: 10, bestLevel: 9 }, 8],
    [{ level: 10, bestLevel: 10 }, 4],
    [{ level: 10, bestLevel: 10, attempt: 2 }, 3],
    [{ level: 99 }, 8],
    [{ level: 0 }, 5],
  ];
  const bad = cases.filter(([args, want]) => introSeconds(args) !== want);
  const readSrc = (f) => readFileSync(new URL(`../src/${f}`, import.meta.url), "utf8");
  const engine = readSrc("components/game/GameEngine.jsx");
  const intro = readSrc("components/game/LevelIntro.jsx");
  const gate = readSrc("components/game/WelcomeGate.jsx");
  const tour = readSrc("components/game/OnboardingTour.jsx");
  const popups = readSrc("components/game/Popups.jsx");
  const home = readSrc("routes/_app/index.jsx");
  const fail = readSrc("components/game/FailScreen.jsx");
  check("v27 fast lane: intro timing + onboarding order",
    bad.length === 0
    && engine.includes("introSeconds({")
    && intro.includes("onClick={onSkip}")
    && gate.includes("guestFirst") && gate.indexOf("{guestFirst && guestBlock}") < gate.indexOf("wg_benefitTourney")
    && !gate.includes("autoFocus")
    && tour.includes("games_played") && tour.includes("WELCOME_KEY")
    && popups.includes("(profile.games_played || 0) < 1")
    && popups.includes("imp10_invite_popup_at")
    && home.includes("beginDaily") && home.includes("onClick={beginDaily}")
    && fail.indexOf("onRetry") < fail.indexOf("<ResultStats"),
    bad.length ? `bad cases ${JSON.stringify(bad)}` : "retry 1.6s / known 2.2s / new 5s / boss 8-4-3s; guest hero first; tour+popups after run 1");
}


// v28: intro goal-gradient dots, sticky end-screen retry, quick sound.
{
  const readSrc = (f) => readFileSync(new URL(`../src/${f}`, import.meta.url), "utf8");
  const intro = readSrc("components/game/LevelIntro.jsx");
  const end = readSrc("components/game/EndScreen.jsx");
  const engine = readSrc("components/game/GameEngine.jsx");
  check("v28: dots + sticky retry + sound toggle",
    intro.includes("goal gradient") && intro.includes("length: 10")
    && end.includes("sticky one-more-run") && end.includes("pb-28")
    && engine.includes('setPref?.("sound_on", !soundOn)'),
    "10 dots with skull boss; retry always reachable; mute without Settings");
}


// v29: device-language auto-detect, gate flags, HUD best-chase chip.
{
  const { detectLang } = await import("../src/lib/i18n.js");
  const { t4 } = await import("../src/lib/i18n4.js");
  const readSrc = (f) => readFileSync(new URL(`../src/${f}`, import.meta.url), "utf8");
  check("v29: lang detect + flags + best chase x10",
    detectLang(["he-IL", "en"]) === "he" && detectLang(["xx", "pt-BR"]) === "pt"
    && detectLang(["xx"]) === "" && detectLang([]) === "" && detectLang(null) === ""
    && readSrc("components/game/LanguagePicker.jsx").includes("navigator.languages")
    && readSrc("components/game/WelcomeGate.jsx").includes("LANGS.map")
    && langs.every((l) => t4(l, "hud_bestChase", { n: 7 }).includes("7"))
    && readSrc("components/game/HUD.jsx").includes("hud_bestChase"),
    "he-IL->he, unsupported->picker; flags on gate; chase chip x10");
}


// v30: mount grace so a stray intro double-tap cannot kill a fresh level.
{
  const readSrc = (f) => readFileSync(new URL(`../src/${f}`, import.meta.url), "utf8");
  const shared = readSrc("components/levels/shared.jsx");
  const guarded = ["Level2Stroop", "Level5StarCatch", "Level6GreenLight",
    "Level7OddEmoji", "Level8SecretNumber", "Level10Boss"]
    .filter((n) => readSrc(`components/levels/${n}.jsx`).includes("inMountGrace(startRef)"));
  check("v30: mount grace on lethal-tap levels",
    shared.includes("MOUNT_GRACE_MS = 350") && guarded.length === 6,
    `350ms grace in ${guarded.join(",")}`);
}


// v31: claimable daily reward on the first home screen.
{
  const home = readFileSync(new URL("../src/routes/_app/index.jsx", import.meta.url), "utf8");
  check("v31: daily claim first-screen",
    home.includes("dailyClaimable") && home.includes("{dailyClaimable && (")
    && home.includes("{!dailyClaimable && (")
    && home.indexOf("{dailyClaimable && (") < home.indexOf("TOURNAMENTS"),
    "returning player claims in one tap; claimed card stays in rewards");
}

// v32: instant tutorial retry, PLAY never hangs on RPC, challenge fail-closed, nick rules at creation.
{
  const readSrc = (f) => readFileSync(new URL(`../src/${f}`, import.meta.url), "utf8");
  const account = readSrc("lib/account.js");
  const friends = readSrc("routes/_app/friends.jsx");
  const profile = readSrc("lib/ProfileContext.jsx");
  check("v32: retry/RPC-timeout/fail-closed/nick-rules",
    account.includes("Promise.race") && account.includes("900")
    && friends.includes('if (v.ok !== true)')
    && profile.includes("validateNickname(name)") && profile.includes("nickInvalid"),
    "tutorial retry 1.6s; nickname RPC 900ms; unverified challenge rejected; reserved/profanity/bot names blocked at creation");
}

// v33: accidental-exit guard.
{
  const engine = readFileSync(new URL("../src/components/game/GameEngine.jsx", import.meta.url), "utf8");
  check("v33: quit two-tap guard", engine.includes("quitArmed") && engine.includes("quitSure"),
    "first EXIT tap with progress only arms; second tap quits");
}

// v37/v42: pause was REMOVED in v42 (owner: pause = cheat) — no button,
// no Esc/P, no auto-pause, no overlay, no paused plumbing in levels.
// PLAY starts a run from
// the bottom nav via shared logic, ready flips in finally, bundle-cache
// self-healing (resource guard, boot watchdog, guard clearing,
// version.json update check on focus, never mid-run).
{
  const readSrc = (f) => readFileSync(new URL(`../src/${f}`, import.meta.url), "utf8");
  const engine = readSrc("components/game/GameEngine.jsx");
  const shared = readSrc("components/levels/shared.jsx");
  const levelFiles = ["Level1Timing","Level2Stroop","Level3Memory","Level4MissingShape",
    "Level5StarCatch","Level6GreenLight","Level7OddEmoji","Level8SecretNumber",
    "Level9Backwards","Level10Boss"];
  const levels = levelFiles.map((n) => readSrc(`components/levels/${n}.jsx`));
  const endScreen = readSrc("components/game/EndScreen.jsx");
  check("v42 no pause: no button/Esc/P/auto-pause/overlay in engine",
    !engine.includes("setPaused") && !engine.includes("pause_btn")
    && !engine.includes("\u23f8") && !engine.includes('e.code === "KeyP"')
    && !engine.includes("visibilitychange") && !engine.includes("paused={"),
    "pause removed entirely; timers keep running on real time");
  check("v42 no pause: levels/shared have no paused plumbing",
    !shared.includes("usePausableTimers") && !shared.includes("useShiftOnResume")
    && shared.includes("export function useTimers")
    && levels.every((src) => !src.includes("paused")),
    "no level can be frozen; hiding the tab only burns your own time");
  check("v42 end screen: exactly one restart button (sticky, one line)",
    (endScreen.match(/onClick=\{onPlayAgain\}/g) || []).length === 1
    && endScreen.includes("whitespace-nowrap")
    && !endScreen.includes("retryFrom1"),
    "duplicate hero+sticky restart buttons merged into the sticky one");
  const shell = readSrc("components/layout/AppShell.jsx");
  const home = readSrc("routes/_app/index.jsx");
  const begin = readSrc("lib/useBeginRun.js");
  const ctx = readSrc("lib/ProfileContext.jsx");
  check("v48 PLAY: bottom green PLAY goes home, home PLAY NOW starts run",
    shell.includes('<Link to="/" aria-label={t(lang, "home")}')
    && !shell.includes("useBeginRun") && !shell.includes("onClick={beginRun}")
    && home.includes("useBeginRun({ nick, setNick })") && home.includes("onClick={begin}")
    && begin.includes("catch") && begin.includes("play_guestFallback")
    && begin.includes("randomGuestNick()") && begin.includes('navigate({ to: "/play"')
    && ctx.includes("finally") && ctx.includes("setReady(true)"),
    "nav PLAY = home screen; home PLAY NOW starts run with guest fallback");
  const guard = readFileSync(new URL("../public/chunk-guard.js", import.meta.url), "utf8");
  const main = readSrc("main.jsx");
  const rootRoute = readSrc("routes/__root.jsx");
  const versionJson = JSON.parse(readFileSync(new URL("../public/version.json", import.meta.url), "utf8"));
  check("v37 cache: resource guard, boot watchdog, guards cleared, version check",
    guard.includes('el.tagName === "SCRIPT"') && guard.includes('el.tagName === "LINK"')
    && guard.includes('"/assets/"') && guard.includes('reloadOnce("resource")')
    && html.includes("__ttBootWatchdog") && html.includes("tt_boot_reload")
    && html.includes("sha256-")
    && main.includes("__ttBooted = true") && main.includes("tt_chunk_reload_")
    && main.includes("sessionStorage.removeItem")
    && versionJson.version === APP_VERSION
    && rootRoute.includes("version.json") && rootRoute.includes('"focus"')
    && rootRoute.includes('startsWith("#/play")'),
    "SCRIPT/LINK /assets/ reload-once; watchdog in index.html; guards cleared after boot; focus check skips mid-run");
}

// Economy tuning core: earnings, sinks, caps and tier sums stay at the
// tuned values (a stray price edit must fail here, not ship silently).
{
  const { LEVEL_COINS, RUN_BONUS, SKIP_PRICE, CHEST_PRICE, BOT_BONUS_DAILY_CAP,
    BOSS_GEMS_FIRST, BOSS_GEMS_REPEAT, MAX_COIN_MULT } = await import("../src/lib/economy.js");
  const price = (id) => POWER_UPS.find((x) => x.id === id)?.price;
  const pack = (id) => PACKS.find((x) => x.id === id);
  const heart = (id) => MAX_HEART_UPGRADES.find((x) => x.id === id)?.price;
  check("economy: level coins 8+4L, run bonus 8L / win 200+30map",
    LEVEL_COINS(1, 1) === 12 && LEVEL_COINS(10, 1) === 48 && LEVEL_COINS(1, 10) === 48
    && RUN_BONUS(5, 1) === 40 && RUN_BONUS(10, 1) === 230 && RUN_BONUS(10, 10) === 500,
    `L1=${LEVEL_COINS(1, 1)} L10=${LEVEL_COINS(10, 1)} bonus5=${RUN_BONUS(5, 1)} win1=${RUN_BONUS(10, 1)} win10=${RUN_BONUS(10, 10)}`);
  check("economy: power-up + skip + chest + pack + heart prices",
    price("hint") === 1500 && price("shield") === 4500 && price("streak_freeze") === 3000
    && price("skip_token") === 15000 && price("plus5s") === 5000 && price("extra_life") === 9000
    && SKIP_PRICE(1, 1) === 12000 && SKIP_PRICE(9, 10) === 33000
    && CHEST_PRICE === 5000
    && pack("pack_basic").price === 4000 && pack("pack_pro").price === 10000
    && pack("pack_mythic").price === 60 && pack("pack_mythic").currency === "gems"
    && heart("max_hearts_4") === 40 && heart("max_hearts_5") === 150,
    "v46: hint1500 shield4500 freeze3000 skip15000 +5s5000 life9000; direct skip 12000+; chest5000; packs 4000/10000/60g; hearts 40/150g");
  // Chest returns: coin roll 2500-4999 (v46 chest price 5000), gem roll 4-8 (odds unchanged).
  let seed3 = 7;
  const rand3 = () => { seed3 = (seed3 * 1103515245 + 12345) % 2147483648; return seed3 / 2147483648; };
  let coinMin = Infinity, coinMax = 0, gemMin = Infinity, gemMax = 0;
  for (let i = 0; i < 20000; i++) {
    const r = rollChest(rand3);
    if (r.type === "coins") { coinMin = Math.min(coinMin, r.amount); coinMax = Math.max(coinMax, r.amount); }
    if (r.type === "gems") { gemMin = Math.min(gemMin, r.amount); gemMax = Math.max(gemMax, r.amount); }
  }
  check("economy: chest returns + invite sum + caps",
    coinMin >= 2500 && coinMax <= 4999 && gemMin >= 4 && gemMax <= 8
    && INVITE_TIERS.reduce((a, b) => a + b, 0) === 8000
    && BOT_BONUS_DAILY_CAP === 3 && BOSS_GEMS_FIRST === 4 && BOSS_GEMS_REPEAT === 1
    && MAX_COIN_MULT === 3,
    `chest coins ${coinMin}-${coinMax} gems ${gemMin}-${gemMax}; invites sum 8000; bot cap 3/day; boss gems 4/1; mult cap 3x`);
  const readSrc = (f) => readFileSync(new URL(`../src/${f}`, import.meta.url), "utf8");
  const ctx = readSrc("lib/ProfileContext.jsx");
  const engine = readSrc("components/game/GameEngine.jsx");
  const cards = readSrc("lib/cards.js");
  check("economy: bot cap + boss gems + mult cap wired",
    ctx.includes("botBonusToday < BOT_BONUS_DAILY_CAP")
    && ctx.includes("BOSS_GEMS_FIRST") && ctx.includes("BOSS_GEMS_REPEAT")
    && engine.includes("Math.min(MAX_COIN_MULT")
    && cards.includes("fx.coinMult = Math.min(3, fx.coinMult)"),
    "recordRun caps bot coins/day, first/repeat boss gems, combined mult capped in engine+cards");
}


// v39: creator-payout double-pay, chat safety, magic-link truth.
{
  const { censorChatText, stripBidiControls } = await import("../src/lib/gameLogic.js");
  const censored = censorChatText("hi FUCK sh1t f.u.c.k \u05e9\u05e8\u05de\u05d5\u05d8\u05d4 puta classic peacock");
  check("v39 chat: multilingual censor, no Scunthorpe false positives",
    censored === "hi \u2022\u2022\u2022 \u2022\u2022\u2022 \u2022\u2022\u2022 \u2022\u2022\u2022 \u2022\u2022\u2022 classic peacock"
    && stripBidiControls("a\u202eevil\u200b") === "aevil"
    && censorChatText("x".repeat(300)).length === 200,
    censored);
  const readSrc = (f) => readFileSync(new URL(`../src/${f}`, import.meta.url), "utf8");
  const friends = readSrc("routes/_app/friends.jsx");
  const payout = friends.slice(friends.indexOf("creator payout claim"));
  check("v39 creator payout: accumulate + mark claimed before paying",
    payout.includes("seenCodes") && payout.includes("claimed = [...claimed, ch.code]")
    && payout.indexOf("saveSocial({ creatorClaimed: claimed })") > -1
    && payout.indexOf("saveSocial({ creatorClaimed: claimed })") < payout.indexOf("addCurrency({ coins: pot })")
    && friends.includes("censorChatText(r.body)") && friends.includes("censorChatText(raw)"),
    "two wins in one visit cannot re-pay; chat cleaned on send+display");
  const legal = readSrc("components/legal/LegalPages.jsx")
    + readSrc("components/legal/legalTranslations.js")
    + readSrc("lib/registrationEmail.js");
  const staleCode = ["sign-in code", "email code", "Type the code",
    "\u05db\u05e0\u05d9\u05e1\u05d4 \u05d1\u05e7\u05d5\u05d3",
    "c\u00f3digo de acceso", "code de connexion", "Anmeldecode",
    "\u0915\u094b\u0921 \u0938\u0947 \u0939\u094b\u0924\u093e"];
  const i18n2 = readSrc("lib/i18n2.js");
  check("v39 magic-link truth + ar L3 tag",
    staleCode.every((w) => !legal.includes(w))
    && legal.includes("sign-in link")
    && i18n2.includes('lvl3Tag:"7 \u0623\u0631\u0642\u0627\u0645\u060c 2.5 \u062b\u0627\u0646\u064a\u0629"'),
    "legal x10 + welcome email say link, not code; ar L3 = 2.5s");
  const ctx = readSrc("lib/ProfileContext.jsx");
  const tourneys = readSrc("lib/tournaments.js");
  const modal = readSrc("components/game/RewardedHeartModal.jsx");
  const profileApi = readSrc("lib/profileApi.js");
  check("v39 canonical claims + bounded lists + translated close",
    ctx.includes("TROPHY_ROAD.find((s) => s.at === rawStep?.at)")
    && tourneys.includes("normalizeNick(n)")
    && modal.includes('aria-label={t3(lang, "close")}')
    && profileApi.includes("].slice(-20)"),
    "trophy step canonical; cloud nicks bidi-stripped; quest claims capped");
}

// v40: retention 1-3 — beat-me deep link, end-screen claim strip,
// streak auto-claim + tomorrow appointment, gated install card.
{
  const { inviteUrl, parseBeatTarget, splitShareLink, resultShareText, dailyShareText } =
    await import("../src/lib/share.js");
  const { retentionStrip } = await import("../src/lib/economy.js");
  const link = inviteUrl("Bob", { score: 99999, level: 99, daily: "2026-12-26" });
  const parsed = parseBeatTarget("?ref=Bob&beat=99999&lvl=99&daily=nope", "");
  const split = splitShareLink(resultShareText({ level: 7, score: 1234, nickname: "Bob", daily: "2026-12-26", lang: "en" }));
  const dailySplit = splitShareLink(dailyShareText({ dateKey: "2026-12-26", level: 6, score: 900, nickname: "Bob", lang: "en" }));
  check("v40 beat-me link: clamped, daily carried, split keeps full URL",
    link.includes("ref=Bob&beat=20000&lvl=10&daily=2026-12-26")
    && parsed.score === 20000 && parsed.level === 10 && parsed.daily === ""
    && parseBeatTarget("?ref=Bob", "") === null
    && split.url.includes("beat=1234&lvl=7&daily=2026-12-26") && !split.text.includes("http")
    && dailySplit.url.includes("beat=900&lvl=6&daily=2026-12-26"),
    link);
  const readSrc = (f) => readFileSync(new URL(`../src/${f}`, import.meta.url), "utf8");
  const ctx = readSrc("lib/ProfileContext.jsx");
  check("v40 beat target is display-only (no payout path reads it)",
    !ctx.includes('get("beat")') && !ctx.includes("beatTarget"),
    "ProfileContext never reads beat/lvl params");
  const dateKey = "2026-12-26";
  const quests = dailyQuests(dateKey);
  const dqBase = { date: dateKey, runs: 0, levels: 0, bestScore: 0, bestLevel: 0, claimed: [] };
  const before = { daily_quests: { ...dqBase }, missions_claimed: [], pass_claimed: [], xp: 90, games_played: 2 };
  const questDone = { ...before, daily_quests: { ...dqBase, runs: 99, levels: 99, bestScore: 9999, bestLevel: 10 } };
  const strip1 = retentionStrip(before, questDone, dateKey);
  const strip2 = retentionStrip(before, { ...before, xp: 100 }, dateKey);
  const strip3 = retentionStrip(before, { ...before, games_played: 3 }, dateKey);
  const strip4 = retentionStrip(before, before, dateKey);
  check("v40 claim strip: newly-claimable quest/pass/mission, else nearest",
    strip1?.claimable === true && strip1.kind === "quest" && quests.some((q) => q.id === strip1.id)
    && strip2?.claimable === true && strip2.kind === "pass" && strip2.id === 1
    && strip3?.claimable === true && strip3.kind === "mission" && strip3.id === "play_3"
    && strip4?.claimable === false && strip4.progress < strip4.target,
    JSON.stringify([strip1, strip2, strip3, strip4].map((x) => x && `${x.kind}:${x.id}:${x.claimable}`)));
  const end = readSrc("components/game/EndScreen.jsx");
  const pwa = readSrc("components/game/PwaPrompt.jsx");
  const home = readSrc("routes/_app/index.jsx");
  check("v40 streak auto-claim + strip + tomorrow + gated install",
    ctx.includes("const claimRes = await claimDaily();")
    && ctx.includes("dailyClaim, claimStrip")
    && ctx.includes("retentionStrip(beforeProfile, ref.current, todayKey())")
    && end.includes("strip_done") && end.includes("streak_claimedTomorrow")
    && end.includes("end_beatWon") && end.includes("claimDailyQuest")
    && pwa.includes("imp10_pwa_eligible") && pwa.includes("!eligible && !flagged")
    && home.includes("<InstallPrompt eligible=") && home.includes("beat_banner"),
    "recordRun auto-claims, EndScreen strip/verdict/tomorrow, install gated");
}

// v41: truthful beat banner, strict daily dates, minute-precise live
// countdowns, storage-safe renders, keyboard one-more-run.
{
  const { validDateKey, parseBeatTarget: parseBeat41 } =
    await import("../src/lib/share.js");
  check("v41 strict daily date (no Feb-31 rollover)",
    validDateKey("2026-12-26") === "2026-12-26"
    && validDateKey("2024-02-29") === "2024-02-29"
    && validDateKey("2026-02-29") === "" && validDateKey("2026-02-31") === ""
    && validDateKey("2026-13-01") === "" && validDateKey("1999-01-01") === ""
    && parseBeat41("?beat=100&lvl=3&daily=2026-02-31", "").daily === "",
    "leap day ok, impossible dates rejected");
  const at = (h, m, sec = 0) => new Date(2026, 11, 26, h, m, sec).getTime();
  const c1 = resetCountdown(at(23, 55, 30));
  const c2 = resetCountdown(at(0, 0, 0));
  const c3 = resetCountdown(at(12, 0, 0));
  check("v41 reset countdown minute precision",
    c1.h === 0 && c1.m === 5 && c2.totalMinutes === 1440
    && c3.h === 12 && c3.m === 0,
    `23:55:30 -> ${c1.h}h ${c1.m}m, noon -> ${c3.h}h ${c3.m}m`);
  const readSrc = (f) => readFileSync(new URL(`../src/${f}`, import.meta.url), "utf8");
  const i18n4 = readSrc("lib/i18n4.js");
  const banners = [...i18n4.matchAll(/beat_banner: "([^"]*)"/g)].map((x) => x[1]);
  check("v41 beat banner makes no false 250-coin promise",
    banners.length === 10 && banners.every((b) => !b.includes("250"))
    && (i18n4.match(/end_retryKey:/g) || []).length === 10,
    "250 is the invite gift, not a duel prize; retry hint x10");
  const end = readSrc("components/game/EndScreen.jsx");
  const home = readSrc("routes/_app/index.jsx");
  const play = readSrc("routes/play.jsx");
  const sheet = readSrc("components/game/ShareSheet.jsx");
  check("v41 storage-safe + keyboard retry + noopener",
    !end.includes("sessionStorage.getItem") && end.includes("safeSessionGet")
    && !home.includes("window.localStorage.getItem")
    && !play.includes("window.localStorage.getItem")
    && end.includes('e.key === "r"') && end.includes("sheet || cardOpen || videoOpen")
    && end.includes("resetCountdown(now)") && home.includes("resetCountdown(now)")
    && sheet.includes('rel="noopener noreferrer"'),
    "blocked storage cannot crash result/home/play; R retries, modals guard");
}

// v43 owner admin panel: hash-only code, owner-nick gate, non-competitive runs.
{
  const readSrc43 = (f) => readFileSync(new URL(`../src/${f}`, import.meta.url), "utf8");
  const admin = readSrc43("lib/admin.js");
  const panel = readSrc43("components/game/AdminPanel.jsx");
  const settings = readSrc43("routes/_app/settings.jsx");
  const engine = readSrc43("components/game/GameEngine.jsx");
  const profile = readSrc43("lib/ProfileContext.jsx");
  check("v62 admin gate: Codeliad only, no code",
    admin.includes('ADMIN_NICK = "Codeliad"')
    && /ADMIN_CODE_HASH = "[0-9a-f]{64}"/.test(admin)
    && !/TRAP-[0-9A-F]{6}/.test(admin + panel + engine + profile)
    && settings.includes("isAdminNick(profile?.nickname) && <AdminPanel />")
    && !panel.includes("verifyAdminCode") && admin.includes("return isAdminNick(nickname)"),
    "panel renders only for Codeliad, opens directly, no code prompt");
  check("v43 admin grants self-only + non-competitive runs",
    profile.includes("isAdminNick(cur.nickname)") && profile.includes("adminGrant")
    && engine.includes("adminRunRef.current ? null : loadSocial().pendingTourney")
    && engine.includes("quit: quit || adminRunRef.current")
    && engine.includes("adminSkip"),
    "no tourney/challenge/best credit for admin runs");
}

// v44 admin code entry: paste normalization + pure-JS SHA-256 fallback
// for webviews without crypto.subtle (correct code failed there in v43).
{
  const { normalizeAdminCode, sha256HexSync } = await import("../src/lib/admin.js");
  check("v44 admin paste normalization + sha256 fallback",
    normalizeAdminCode(" ` 12 34 ` ") === "1234"
    && normalizeAdminCode("“1234”") === "1234"
    && sha256HexSync("abc") === "ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad"
    && sha256HexSync("") === "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855",
    "backticks/spaces/quotes stripped; sync hash matches SHA-256 vectors");
}

// v45 every map different: twists, slot mini-games, maintenance gate,
// admin gift distribution, difficulty curve.
{
  const { MAP_TWISTS, SLOT_GAMES, twistClockSeconds, mirrorApplies } = await import("../src/lib/mapTwists.js");
  const { I18N5_KEYS, I18N5_LANGS, t5 } = await import("../src/lib/i18n5.js");
  const langs10 = ["en","he","ar","ru","es","pt","fr","de","hi","tr"];
  const i18nOk = langs10.every((l) => I18N5_KEYS.every((k) => (I18N5_LANGS[l]?.[k] || "").length > 2));
  const twistsOk = MAP_TWISTS.length === 10
    && new Set(MAP_TWISTS.map((t) => t.id)).size === 10
    && Object.keys(SLOT_GAMES).length === 90
    && twistClockSeconds(1, 5) === 0
    && mirrorApplies(9, 1) && !mirrorApplies(9, 10);
  const engine = readFileSync(new URL("../src/components/game/GameEngine.jsx", import.meta.url), "utf8");
  const gate = readFileSync(new URL("../src/components/game/MaintenanceGate.jsx", import.meta.url), "utf8");
  const giftSql = readFileSync(new URL("../supabase-admin-gifts-v45.sql", import.meta.url), "utf8");
  check("v45 maps: 10 distinct twists + slot mini-games + clock curve",
    twistsOk && i18nOk && t5("he", "twistName10").includes("הכול"),
    "90 unique slots; mirror glyph-only; i18n5 x10 complete");
  check("v45 maintenance: auto-reopen 14:30 IL + admin bypass",
    gate.includes("2026-12-27T14:30:00+02:00") && gate.includes("isAdminNick")
    && engine.includes("twist-") && engine.includes("mapGameDef"),
    "time-based gate cannot stay stuck; Codeliad+code bypasses");
  check("v45 admin gifts: server-gated RPC + log + idempotency",
    giftSql.includes("admin_users") && giftSql.includes("is_game_admin")
    && giftSql.includes("idempotency_key") && giftSql.includes("lower(nickname) = 'codeliad'")
    && !giftSql.includes("grant execute on function public.admin_send_gift(text,int,int,int,int,text) to anon"),
    "only server-marked admin; nicknames only; caps + gift log");
}

// v46: every map 2-10 has >=3 truly-different tasks + logical prices
// (owner: v45 felt like only design changed; skip must cost >=10,000).
{
  const { slotsForMap, twistClockSeconds } = await import("../src/lib/mapTwists.js");
  const { I18N6_KEYS, I18N6_LANGS } = await import("../src/lib/i18n6.js");
  const langs10 = ["en","he","ar","ru","es","pt","fr","de","hi","tr"];
  const i18nOk = langs10.every((l) => I18N6_KEYS.every((k) => (I18N6_LANGS[l]?.[k] || "").length > 2));
  const perMapOk = [2,3,4,5,6,7,8,9,10].every((m) => {
    const slots = slotsForMap(m);
    return slots.length === 10
      && new Set(slots.map((x) => x.game)).size === slots.length;
  });
  const clockOk = [2,6,10].every((m) => slotsForMap(m).every(
    ({ level }) => twistClockSeconds(m, level) >= 10));
  const engine = readFileSync(new URL("../src/components/game/GameEngine.jsx", import.meta.url), "utf8");
  const intro = readFileSync(new URL("../src/components/game/LevelIntro.jsx", import.meta.url), "utf8");
  check("v46/v56 maps: 10 different tasks per map 2-10 + i18n6 x10",
    perMapOk && clockOk && i18nOk
    && engine.includes("MapGame") && engine.includes("mapGameDef")
    && intro.includes("mapGameDef") && intro.includes("newTrapsHere"),
    "90 slots, distinct games per map, clocks never make a slot impossible");
  const { SKIP_PRICE, CHEST_PRICE, POWER_UPS } = await import("../src/lib/economy.js");
  const { PACKS } = await import("../src/lib/cards.js");
  const { discountedPrice } = await import("../src/lib/discount.js");
  const fakeDiscount = { shop_discount_until: new Date(Date.now() + 3600000).toISOString() };
  const priceOf = (id) => POWER_UPS.find((x) => x.id === id)?.price;
  check("v46 prices: skip >=10,000 even discounted, logical sinks",
    SKIP_PRICE(1, 1) >= 12000
    && discountedPrice(SKIP_PRICE(1, 1), fakeDiscount) >= 10000
    && SKIP_PRICE(9, 10) > SKIP_PRICE(1, 1)
    && priceOf("skip_token") === 15000
    && priceOf("hint") === 1500 && priceOf("shield") === 4500
    && priceOf("plus5s") === 5000 && priceOf("extra_life") === 9000
    && CHEST_PRICE === 5000
    && PACKS.find((x) => x.id === "pack_basic")?.price === 4000
    && PACKS.find((x) => x.id === "pack_pro")?.price === 10000
    && engine.includes("discountedPrice(SKIP_PRICE(level, map), profile)"),
    "displayed skip price = charged price, discount still applies");
}

// v49 Saturday Party event: fixed date, once-only prizes, 10 langs.
{
  const ev = await import("../src/lib/saturdayEvent.js");
  const langs10 = ["en","he","ar","ru","es","pt","fr","de","hi","tr"];
  // Sat 2027-01-02 19:00 Asia/Jerusalem (UTC+2) = 17:00 UTC, 1 hour.
  check("v49 event dates: Sat 2027-01-02 19:00-20:00 Israel",
    ev.EVENT_START_MS === Date.UTC(2027, 0, 2, 17, 0, 0)
    && ev.EVENT_END_MS - ev.EVENT_START_MS === 3600000
    && new Date(ev.EVENT_START_MS).getUTCDay() === 6
    && ev.eventPhase(ev.EVENT_START_MS - 1) === "before"
    && ev.eventPhase(ev.EVENT_START_MS) === "live"
    && ev.eventPhase(ev.EVENT_END_MS - 1) === "live"
    && ev.eventPhase(ev.EVENT_END_MS) === "ended",
    "19:00 IST = 17:00 UTC; live for exactly one hour");
  const p = ev.countdownParts(2 * 86400000 + 3 * 3600000 + 4 * 60000 + 5000);
  check("v49 event countdown parts",
    p.days === 2 && p.hours === 3 && p.mins === 4 && p.secs === 5
    && ev.countdownParts(-1000).secs === 0);
  const fresh = { event_claimed: [], event_gift_count: 0 };
  const live = ev.EVENT_START_MS + 60000;
  check("v49 event prizes once-only + admin/quit excluded",
    ev.canClaimEventEntry(fresh, live)
    && !ev.canClaimEventEntry({ ...fresh, event_claimed: [ev.EVENT_ENTRY_KEY] }, live)
    && !ev.canClaimEventEntry(fresh, ev.EVENT_START_MS - 1)
    && !ev.canClaimEventEntry(fresh, ev.EVENT_END_MS)
    && !ev.canClaimEventEntry(null, live)
    && ev.canClaimEventWin(fresh, { won: true }, live)
    && !ev.canClaimEventWin({ ...fresh, event_claimed: [ev.EVENT_WIN_KEY] }, { won: true }, live)
    && !ev.canClaimEventWin(fresh, { won: true, quit: true }, live)
    && !ev.canClaimEventWin(fresh, { won: false }, live)
    && !ev.canClaimEventWin(fresh, { won: true }, ev.EVENT_END_MS),
    "entry+win once per profile; quit/admin runs and off-hours pay nothing");
  check("v49 event gift cap + win prize scales with map",
    ev.canClaimEventGift({ ...fresh, event_gift_count: ev.EVENT_GIFT_MAX - 1 }, live)
    && !ev.canClaimEventGift({ ...fresh, event_gift_count: ev.EVENT_GIFT_MAX }, live)
    && ev.eventWinPrize(1).coins === 50000 && ev.eventWinPrize(1).gems === 250
    && ev.eventWinPrize(10).coins === 140000 && ev.eventWinPrize(10).gems === 700
    && ev.eventWinPrize(5).coins > ev.eventWinPrize(1).coins
    && ev.eventWinPrize(99).map === 10 && ev.eventWinPrize(0).map === 1
    && ev.EVENT_ENTRY.coins === 2500 && ev.EVENT_ENTRY.gems === 10
    && ev.EVENT_WIN_CARDS.length === 3,
    "gifts capped; map1 50k/250 -> map10 140k/700 + 3 rare cards + party skin/frame");
  const ph = (v) => [...String(v).matchAll(/\{(\w+)\}/g)].map((x) => x[1]).sort().join(",");
  const i18nOk = langs10.every((l) => ev.EVENT_I18N_KEYS.every((k) => {
    const v = ev.EVENT_I18N_LANGS[l]?.[k];
    return typeof v === "string" && v.length > 0
      && ph(v) === ph(ev.EVENT_I18N_LANGS.en[k]);
  }));
  check("v49 event i18n x10 complete + placeholders",
    i18nOk && ev.tEvent("he", "title").includes("איוונט שבת")
    && ev.tEvent("he", "disclaimer").includes("לא כסף אמיתי"),
    `${ev.EVENT_I18N_KEYS.length} keys x 10 langs, in-game-only disclaimer in Hebrew`);
  const readSrc49 = (f) => readFileSync(new URL(`../src/${f}`, import.meta.url), "utf8");
  const overlay = readSrc49("components/game/SaturdayEvent.jsx");
  const profile = readSrc49("lib/ProfileContext.jsx");
  const panel = readSrc49("components/game/AdminPanel.jsx");
  const root = readSrc49("routes/__root.jsx");
  const home = readSrc49("routes/_app/index.jsx");
  const sound = readSrc49("lib/sound.js");
  check("v49 event wired: banner+overlay+admin test, no test prizes",
    home.includes("<EventBanner />") && root.includes("<EventOverlay />")
    && overlay.includes("Fireworks") && overlay.includes("claimEventGift")
    && profile.includes("canClaimEventWin(cur, run)")
    && panel.includes("setEventTestMode")
    && sound.includes("startEventMusic") && sound.includes("stopEventMusic"),
    "home countdown, whole-game layer, owner-only local test mode");
}

// v51 social channels + follow/like gift
{
  const i7 = await import("../src/lib/i18n7.js");
  const langs10 = ["en","he","ar","ru","es","pt","fr","de","hi","tr"];
  const ok = langs10.every(l=>i7.I18N7_KEYS.every(k=>typeof i7.I18N7_LANGS[l]?.[k]==="string"&&i7.I18N7_LANGS[l][k].length>0));
  const read=(f)=>readFileSync(new URL(`../src/${f}`,import.meta.url),"utf8");
  const home=read("routes/_app/index.jsx"), prof=read("lib/ProfileContext.jsx"), comp=read("components/home/SocialChannels.jsx");
  check("v51 channels+gift x10 once-only",
    ok && i7.CHANNELS.length===4 && i7.SOCIAL_GIFT_COINS===5000
    && i7.CHANNELS[0].url.includes("@lunatownstories") && i7.CHANNELS[3].url.includes("traptown10")
    && home.includes("<FollowUs />") && home.includes("<SocialGiftBanner")
    && prof.includes("social_gift_claimed") && prof.includes("+ 5000")
    && comp.includes("imp10_social_gift_claimed"),
    "4 channels, 5000 once per device/profile, i18n7 x10");
}


// v52 social gift gate: 20s away + return + confirm, no fake verification
{
  const read=(f)=>readFileSync(new URL(`../src/${f}`,import.meta.url),"utf8");
  const comp=read("components/home/SocialChannels.jsx");
  check("v52 gift gate 20s-away+confirm",
    comp.includes("AWAY_MS = 20000") && comp.includes("visibilitychange")
    && comp.includes("imp10_social_gift_pending") && comp.includes("giftConfirmQ")
    && comp.includes("giftTooFast") && !comp.includes('onClick={claim} disabled={busy} className="btn-3d btn-green mt-4 w-full py-3 text-lg disabled:opacity-60">\n              {t7(lang, "giftDid")}'),
    "must open channel, stay away 20s, return, confirm; once-only claim unchanged");
}

// v53 guest gate: 3 games then registration
{
  const read=(f)=>readFileSync(new URL(`../src/${f}`,import.meta.url),"utf8");
  const gate=read("lib/guestGate.js"), play=read("routes/play.jsx"), home=read("routes/_app/index.jsx"), wg=read("components/game/WelcomeGate.jsx");
  check("v53 guest 3-game registration gate",
    gate.includes("GUEST_GAME_LIMIT = 3") && gate.includes("imp10_guest_games")
    && play.includes("guestGateBlocked") && play.includes("countGuestGame") && play.includes("<WelcomeGate force />")
    && home.includes("guestGateBlocked(profile, registered)")
    && wg.includes("gateTitle") && wg.includes("!force && guestBlock"),
    "counter persisted, play+home blocked, forced register modal x10");
}

// v54 full guide: 12 pages x10, next/back/skip, auto new player, buttons
{
  const read=(f)=>readFileSync(new URL(`../src/${f}`,import.meta.url),"utf8");
  const tour=read("components/game/OnboardingTour.jsx"), data=read("lib/guideData.js"),
    home=read("routes/_app/index.jsx"), settings=read("routes/_app/settings.jsx");
  const langs=["en","he","ar","ru","es","pt","fr","de","hi","tr"];
  check("v54 guide 12 pages x10 + buttons",
    langs.every(l=>data.includes(`"${l}": [[`)) && data.includes("5,000") && data.includes("Eastern Time")
    && tour.includes("imp10-open-guide") && tour.includes("GUIDE_PAGES") && tour.includes("guestGateBlocked")
    && home.includes("<GuideButton") && settings.includes("<GuideButton") && settings.includes("auto={false}"),
    "guide explains play/maps/levels/coins/shop/cards/tournament/friends/register/follow/event x10");
}

// v56: every map truly different + text/timer truth (owner 28.12).
{
  const { allMapGames, mapGameDef, requiredSeconds, difficultyFor } = await import("../src/lib/mapGames.js");
  const { twistClockSeconds } = await import("../src/lib/mapTwists.js");
  const all = allMapGames();
  const namesUnique = new Set(all.map((x) => x.nameEn)).size === 90;
  const rulesUnique = new Set(all.filter((x) => x.kind !== "boss").map((x) => `${x.kind}:${x.variant}`)).size === 81;
  const perLevelKindDiffers = Array.from({ length: 9 }, (_, l) =>
    new Set(all.filter((x) => x.level === l + 1).map((x) => x.kind)).size === 9).every(Boolean);
  const clockNeverImpossible = [2, 6, 10].every((m) =>
    Array.from({ length: 10 }, (_, l) => l + 1)
      .every((l) => twistClockSeconds(m, l) >= requiredSeconds(m, l) + 3));
  const difficultyRises = difficultyFor(10, 9).d > difficultyFor(10, 1).d
    && difficultyFor(10, 1).d > difficultyFor(2, 1).d
    && difficultyFor(10, 9).perRoundMs < difficultyFor(2, 1).perRoundMs;
  const map10l1 = mapGameDef(10, 1);
  check("v56 maps: 90 unique tasks, no shared rule, clock >= needed+3",
    all.length === 90 && namesUnique && rulesUnique && perLevelKindDiffers
    && clockNeverImpossible && difficultyRises && map10l1.kind === "timing",
    `names=${new Set(all.map((x) => x.nameEn)).size} rules=81 clock10/1=${twistClockSeconds(10, 1)}s needed=${requiredSeconds(10, 1).toFixed(1)}s`);
}

// v58: 24h mystery gift + raffle-at-10 campaign (owner 28.12).
{
  const fs = await import("node:fs");
  const camp = fs.readFileSync("src/components/home/Campaign24.jsx", "utf8");
  const ctx = fs.readFileSync("src/lib/ProfileContext.jsx", "utf8");
  const home = fs.readFileSync("src/routes/_app/index.jsx", "utf8");
  check("v58 campaign: 24h mystery gift once + raffle at 10, no fake count",
    camp.includes("2026-12-29T09:00:00+02:00") && camp.includes("10")
    && ctx.includes("claimMysteryGift") && ctx.includes("imp10_mystery_gift_claimed")
    && home.includes("<Campaign24") && !camp.includes("registeredCount"),
    "ends 2026-12-29 09:00 IST");
}

console.log(failures ? `\n${failures} FAILURE(S)` : "\nAll audit checks passed.");
process.exit(failures ? 1 : 0);
