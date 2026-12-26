// Static audit: run before every deploy (`npm run audit`).
// Catches the bug classes found in v18.3/v18.4: version drift between
// index.html and the UI, displayed odds that don't match the roll,
// and missing translation keys in any of the 10 languages.
import { readFileSync } from "node:fs";
import { APP_VERSION } from "../src/lib/version.js";
import {
  CHEST_ODDS, rollChest, MISSIONS, ACHIEVEMENTS, POWER_UPS, SKINS, FRAMES,
  EFFECTS, MAX_HEART_UPGRADES, PREMIUM_PACKS, STREAK_MILESTONES, dailyQuests,
  DAILY_REWARDS, PASS_TIERS, passTierForXp,
} from "../src/lib/economy.js";
import { WHEEL_PRIZES, INVITE_TIERS, MAPS } from "../src/lib/maps.js";
import { RARITIES, CARDS, PACKS } from "../src/lib/cards.js";
import { levelPoints, makeRng } from "../src/lib/gameLogic.js";
import { LEGAL_UI, LEGAL_TRANSLATIONS } from "../src/components/legal/legalTranslations.js";
import { isoWeekKey, nextMondayReset } from "../src/lib/week.js";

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
  const pages = ["privacy", "terms", "cookies", "deletion", "contact"];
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

// 8. Onboarding tour: 11 strings (8 steps + next/skip/play) per language.
{
  const src = readFileSync(new URL("../src/components/game/OnboardingTour.jsx", import.meta.url), "utf8");
  const bad = langs.filter((l) => {
    const line = src.split("\n").find((x) => x.trim().startsWith(`${l}:[`));
    return !line || (line.match(/","/g) || []).length !== 10;
  });
  check("onboarding 11 strings x10", bad.length === 0, bad.join(",") || "10 langs");
}

check("pass tiers 20 ascending", PASS_TIERS.length === 20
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
  check("level difficulty floors",
    l5.includes("Math.min(20, 11 + map)") && l5.includes("Math.max(10000,")
    && l6.includes("Math.max(240,") && l1.includes("Math.max(50,")
    && l9.includes("backwardsWordsForMap(map)"),
    "L5 need/time, L6 reaction, L1 tolerance, L9 word tiers");
}

// 10. Every pure lib module imports cleanly in Node (top-level errors,
// circular-import breakage) — browser-only modules excluded.
{
  const pure = ["bots", "cards", "discount", "economy", "gameData", "gameLogic",
    "i18n", "i18n2", "i18n3", "i18n4", "maps", "profileApi", "registrationEmail",
    "share", "tournaments", "utils", "version", "week"];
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
    owned_skins: ["neon", "neon", 7, null], achievements: ["a", "a"],
    equipped_cards: ["shield_card", "shield_card", "not_owned_card"],
    cards: { shield_card: 99 },
    map_progress: { 1: 99, 2: -5 },
  });
  check("hostile profile normalized",
    p.nickname === "Hacker" && p.coins === 0 && p.gems === 0
    && p.unlocked_map === 10 && p.current_map === 1 && p.max_hearts === 5
    && p.best_level === 10 && p.best_score === 20000 && p.invites_count === 10
    && p.xp === 0 && p.owned_skins.length === 1 && p.achievements.length === 1
    && p.equipped_cards.length === 1 && p.cards.shield_card === 5
    && p.map_progress[1] === 10 && p.map_progress[2] === 0,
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

console.log(failures ? `\n${failures} FAILURE(S)` : "\nAll audit checks passed.");
process.exit(failures ? 1 : 0);
