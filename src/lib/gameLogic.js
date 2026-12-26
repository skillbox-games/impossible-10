// Pure helpers: seeded RNG, scoring, share text.

export function makeRng(seedString) {
  let h = 1779033703 ^ seedString.length;
  for (let i = 0; i < seedString.length; i++) {
    h = Math.imul(h ^ seedString.charCodeAt(i), 3432918353);
    h = (h << 13) | (h >>> 19);
  }
  let a = h >>> 0;
  return function rng() {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function pick(rng, arr) {
  return arr[Math.floor(rng() * arr.length)];
}

export function shuffle(rng, arr) {
  const out = [...arr];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

export function intBetween(rng, min, max) {
  return Math.floor(rng() * (max - min + 1)) + min;
}

export function todayKey(date = new Date()) {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

export function prettyDate(date = new Date()) {
  return date.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });
}

// Speed-based points: faster = more. Cap keeps it fair.
export function levelPoints(levelNumber, elapsedMs, streak) {
  const base = 100 + levelNumber * 40;
  const speedBonus = Math.max(0, Math.round((12000 - Math.min(elapsedMs, 12000)) / 60));
  const streakBonus = streak > 1 ? (streak - 1) * 25 : 0;
  return base + speedBonus + streakBonus;
}

export async function copyToClipboard(text) {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    const el = document.createElement("textarea");
    el.value = text;
    el.setAttribute("readonly", "");
    el.style.position = "fixed";
    el.style.opacity = "0";
    document.body.appendChild(el);
    el.select();
    const ok = document.execCommand("copy");
    document.body.removeChild(el);
    return ok;
  }
}

export function normalizeNick(raw) {
  // eslint-disable-next-line no-control-regex -- intentional sanitization
  const clean = (raw || "").replace(/[<>"'`\\\u0000-\u001f\u007f\u200b-\u200f\u202a-\u202e\u2066-\u2069\ufeff]/g, "").trim().replace(/\s+/g, " ");
  return [...clean].slice(0, 16).join("");
}

// One-tap guest play: a fun auto-nickname so a first-time player never
// hits a "nickname too short" wall before their first run. They can
// register (and keep progress) later; the name is <=16 chars and
// normalizeNick-safe by construction.
const GUEST_NAMES = ["TrapFox", "SneakyCat", "TurboPanda", "LuckyOwl",
  "CosmicFrog", "NinjaSloth", "BraveKiwi", "PixelWolf", "HappyHippo", "ZoomZebra"];
export function randomGuestNick(rand = Math.random) {
  const name = GUEST_NAMES[Math.floor(rand() * GUEST_NAMES.length) % GUEST_NAMES.length];
  return `${name}${100 + Math.floor(rand() * 9900)}`;
}
