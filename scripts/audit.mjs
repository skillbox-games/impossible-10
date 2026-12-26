// Static audit: run before every deploy (`npm run audit`).
// Catches the bug classes found in v18.3/v18.4: version drift between
// index.html and the UI, displayed odds that don't match the roll,
// and missing translation keys in any of the 10 languages.
import { readFileSync } from "node:fs";
import { APP_VERSION } from "../src/lib/version.js";
import { CHEST_ODDS, rollChest } from "../src/lib/economy.js";
import { WHEEL_PRIZES } from "../src/lib/maps.js";
import { RARITIES } from "../src/lib/cards.js";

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

// 4. i18n4 key parity across all 10 languages
const src = readFileSync(new URL("../src/lib/i18n4.js", import.meta.url), "utf8");
const langs = ["en", "he", "ar", "ru", "es", "pt", "fr", "de", "hi", "tr"];
const keysByLang = {};
for (const lang of langs) {
  const start = src.indexOf(`  ${lang}: {`);
  const end = src.indexOf("\n  },", start);
  const block = src.slice(start, end);
  keysByLang[lang] = new Set([...block.matchAll(/(?:^|[\s{,])([a-z][a-zA-Z0-9_]*):\s*"/gm)].map((m) => m[1]));
}
const enKeys = keysByLang.en;
for (const lang of langs.slice(1)) {
  const missing = [...enKeys].filter((k) => !keysByLang[lang].has(k));
  const extra = [...keysByLang[lang]].filter((k) => !enKeys.has(k));
  check(`i18n4 ${lang} parity`, missing.length === 0 && extra.length === 0,
    missing.length || extra.length ? `missing=${missing} extra=${extra}` : `${enKeys.size} keys`);
}

console.log(failures ? `\n${failures} FAILURE(S)` : "\nAll audit checks passed.");
process.exit(failures ? 1 : 0);
