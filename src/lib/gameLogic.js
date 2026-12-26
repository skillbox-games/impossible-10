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

/** Time until local midnight as {h, m}, rounded UP to the next minute
 *  so "5 minutes left" never displays as 0h 0m / a bare "1h". Local
 *  setHours keeps it correct across DST transitions. */
export function resetCountdown(now = Date.now()) {
  const midnight = new Date(now);
  midnight.setHours(24, 0, 0, 0);
  const totalMinutes = Math.max(1, Math.ceil((midnight.getTime() - now) / 60000));
  return { h: Math.floor(totalMinutes / 60), m: totalMinutes % 60, totalMinutes };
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

// ---- Nickname change (Settings): first change free, then 5 gems each.
// The count lives on the profile (nickname_changes) so it persists in
// localStorage for guests and in the cloud progress JSON for registered
// players; the DB trigger in supabase-nickname-change-v23.sql enforces
// the same rule server-side. ----
export const NICKNAME_CHANGE_COST_GEMS = 5;
export function nicknameChangeCost(profile) {
  const changes = Math.floor(Number(profile?.nickname_changes));
  return Number.isFinite(changes) && changes >= 1 ? NICKNAME_CHANGE_COST_GEMS : 0;
}

// Staff/impersonation names nobody may rename into (exact token or the
// whole squashed name, optionally followed by digits: "admin123").
const RESERVED_NICKS = ["admin", "administrator", "support", "moderator",
  "mod", "system", "official", "staff", "owner", "root", "superuser",
  "helpdesk", "verified", "anonymous", "bot", "traptown", "traptown10",
  "skillbox"];
// Basic multilingual profanity filter (the game's 10 languages). Token
// matching avoids Scunthorpe-style false positives ("ClassicFox",
// "Peacock"); a short list of strong words is also matched squashed so
// "f.u.c.k" / "xXfuckXx" cannot slip through. Not exhaustive — it is a
// first line, backed by the unique-name index and reporting.
const PROFANE_TOKENS = new Set([
  "fuck", "fucking", "fucker", "shit", "bitch", "cunt", "dick", "cock",
  "pussy", "whore", "slut", "asshole", "nigger", "nigga", "faggot", "retard",
  "porn", "sex", "anal", "rape", "rapist", "pedo", "nazi", "hitler",
  "זין", "כוס", "חרא", "מניאק", "מנייאק", "שרמוטה", "זונה", "הומו", "מפגר",
  "كس", "زب", "شرموطة", "قحبة", "منيوك", "خرا",
  "хуй", "пизда", "блять", "сука", "ебать", "мудак", "говно",
  "puta", "puto", "mierda", "cono", "joder", "cabron", "maricon",
  "merda", "caralho", "foda", "viado", "buceta",
  "pute", "merde", "connard", "salope", "encule",
  "scheisse", "scheiße", "hurensohn", "fotze", "wichser", "arschloch",
  "madarchod", "bhenchod", "chutiya", "gandu", "randi", "lund",
  "चूतिया", "गांडू", "रंडी",
  "amk", "orospu", "sik", "yarrak",
]);
const PROFANE_SQUASHED = ["fuck", "shit", "bitch", "whore", "slut",
  "pussy", "nigger", "nigga", "faggot", "retard", "porn",
  "שרמוטה", "מניאק", "בןזונה"];

// Fold case, accents and common leetspeak so "F.U.C.K", "sh1t" and
// "pütä" compare equal to their plain forms.
function foldNick(s) {
  return s.toLowerCase().normalize("NFKD")
    .replace(/[\u0300-\u036f\u064b-\u0652]/g, "")
    .replace(/0/g, "o").replace(/1/g, "i").replace(/3/g, "e")
    .replace(/4/g, "a").replace(/5/g, "s").replace(/7/g, "t")
    .replace(/@/g, "a").replace(/\$/g, "s").replace(/!/g, "i");
}

/** Validate a proposed nickname for the Settings rename flow.
 *  Returns { ok, nick, reason } with reason one of
 *  short | long | chars | reserved | profanity. Uniqueness and the
 *  gem cost are checked by the caller (local store + server RPC). */
export function validateNickname(raw) {
  const trimmed = typeof raw === "string" ? raw.trim() : "";
  const nick = normalizeNick(trimmed);
  if ([...trimmed].length > 16) return { ok: false, reason: "long", nick };
  if ([...nick].length < 2) return { ok: false, reason: "short", nick };
  // Anything normalizeNick had to strip (angle brackets, quotes,
  // control/bidi characters) is rejected, not silently cleaned.
  if (nick !== trimmed.replace(/\s+/g, " ")) return { ok: false, reason: "chars", nick };
  if (!/^[\p{L}\p{N} _.\-\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]+$/u.test(nick)
      || !/[\p{L}\p{N}]/u.test(nick)) {
    return { ok: false, reason: "chars", nick };
  }
  const folded = foldNick(nick);
  const tokens = folded.split(/[^\p{L}\p{N}]+/u).filter(Boolean);
  const squashed = tokens.join("");
  // Reserved check runs on the unfolded name too: leetspeak folding
  // would turn "admin123" into "admini2e" and hide the digit suffix.
  const rawTokens = nick.toLowerCase().split(/[^\p{L}\p{N}]+/u).filter(Boolean);
  const rawSquashed = rawTokens.join("");
  const reserved = RESERVED_NICKS.some((r) => squashed === r || rawSquashed === r
    || [...tokens, ...rawTokens].some((tok) => tok === r
      || new RegExp(`^${r}\\d+$`).test(tok)));
  if (reserved) return { ok: false, reason: "reserved", nick };
  if (tokens.some((tok) => PROFANE_TOKENS.has(tok))
      || PROFANE_SQUASHED.some((w) => squashed.includes(w))) {
    return { ok: false, reason: "profanity", nick };
  }
  return { ok: true, nick };
}

// ---- Group chat safety ----
// Nicknames already strip control/bidi characters; chat bodies did not,
// so a crafted message could visually spoof another player (bidi
// override) and the old chat filter only knew 8 English words in a
// 10-language game. censorChatText strips control/bidi/zero-width
// characters and censors the same multilingual profanity list used for
// nicknames (folded, so leetspeak/dotted variants match too). Applied
// on send AND on display, so messages from older clients are cleaned.
export function stripBidiControls(raw) {
  // eslint-disable-next-line no-control-regex -- intentional sanitization
  return String(raw || "").replace(/[\u0000-\u001f\u007f\u200b-\u200f\u202a-\u202e\u2066-\u2069\ufeff]/g, "");
}
export function censorChatText(raw) {
  const clean = [...stripBidiControls(raw).replace(/\s+/g, " ").trim()].slice(0, 200).join("");
  return clean.split(/(\s+)/).map((part) => {
    if (!part.trim()) return part;
    const core = foldNick(part).replace(/[^\p{L}\p{N}]+/gu, "");
    if (!core) return part;
    return PROFANE_TOKENS.has(core) || PROFANE_SQUASHED.some((w) => core.includes(w))
      ? "•••" : part;
  }).join("");
}
