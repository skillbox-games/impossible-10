// v43 owner admin panel, v44 code-entry fix. Gate: the registered
// owner nickname plus a secret code. Only the SHA-256 hash of the
// code lives in the bundle — never the code itself. The panel UI
// renders only for the owner nickname, so regular players see no
// button or hint. This is a client-side convenience gate (the coin
// economy is client-side too); it is not a server security boundary,
// and admin runs are marked non-competitive so they never submit
// tournament/challenge scores.
import { IS_PORTAL } from "./portal.js";

export const ADMIN_NICK = "Codeliad";
const ADMIN_CODE_HASH = "a4ff455c5ff643e16a56abbd50f482859c56f2561215558287bff7e4e8a8b7b4";
const UNLOCK_KEY = "imp10_admin_unlocked";
export const ADMIN_START_KEY = "imp10_admin_start";

export function isAdminNick(nickname) {
  if (IS_PORTAL) return false; // no owner admin/gifts in the portal build
  return String(nickname || "").trim().toLowerCase() === ADMIN_NICK.toLowerCase();
}

// v44: pasting from chat often drags along backticks, quotes, spaces
// or invisible marks — strip all of that so a copy-paste just works.
// Also fold Arabic-Indic digits to ASCII (some phone keyboards).
export function normalizeAdminCode(code) {
  return String(code || "")
    .replace(/[٠-٩]/g, (d) => String(d.charCodeAt(0) - 0x660))
    .replace(/[۰-۹]/g, (d) => String(d.charCodeAt(0) - 0x6f0))
    .replace(/[\s`'"‘’“”«»\u200b-\u200f\ufeff]/g, "")
    .toUpperCase();
}

// Pure-JS SHA-256 (sync) fallback: some in-app webviews / PWAs have
// no crypto.subtle, which made even the correct code fail in v43.
const SHA256_K = [
  0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1, 0x923f82a4, 0xab1c5ed5,
  0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3, 0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174,
  0xe49b69c1, 0xefbe4786, 0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da,
  0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147, 0x06ca6351, 0x14292967,
  0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13, 0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85,
  0xa2bfe8a1, 0xa81a664b, 0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070,
  0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a, 0x5b9cca4f, 0x682e6ff3,
  0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208, 0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2,
];

export function sha256HexSync(text) {
  const bytes = new TextEncoder().encode(text);
  const bitLen = bytes.length * 8;
  const padded = new Uint8Array((((bytes.length + 9 + 63) >> 6) << 6));
  padded.set(bytes);
  padded[bytes.length] = 0x80;
  const view = new DataView(padded.buffer);
  view.setUint32(padded.length - 4, bitLen >>> 0);
  view.setUint32(padded.length - 8, Math.floor(bitLen / 0x100000000));
  let h = [0x6a09e667, 0xbb67ae85, 0x3c6ef372, 0xa54ff53a, 0x510e527f, 0x9b05688c, 0x1f83d9ab, 0x5be0cd19];
  const w = new Uint32Array(64);
  const rotr = (x, n) => (x >>> n) | (x << (32 - n));
  for (let off = 0; off < padded.length; off += 64) {
    for (let i = 0; i < 16; i++) w[i] = view.getUint32(off + i * 4);
    for (let i = 16; i < 64; i++) {
      const s0 = rotr(w[i - 15], 7) ^ rotr(w[i - 15], 18) ^ (w[i - 15] >>> 3);
      const s1 = rotr(w[i - 2], 17) ^ rotr(w[i - 2], 19) ^ (w[i - 2] >>> 10);
      w[i] = (w[i - 16] + s0 + w[i - 7] + s1) >>> 0;
    }
    let [a, b, c, d, e, f, g, hh] = h;
    for (let i = 0; i < 64; i++) {
      const s1 = rotr(e, 6) ^ rotr(e, 11) ^ rotr(e, 25);
      const ch = (e & f) ^ (~e & g);
      const t1 = (hh + s1 + ch + SHA256_K[i] + w[i]) >>> 0;
      const s0 = rotr(a, 2) ^ rotr(a, 13) ^ rotr(a, 22);
      const maj = (a & b) ^ (a & c) ^ (b & c);
      const t2 = (s0 + maj) >>> 0;
      hh = g; g = f; f = e; e = (d + t1) >>> 0;
      d = c; c = b; b = a; a = (t1 + t2) >>> 0;
    }
    h = h.map((v, i) => (v + [a, b, c, d, e, f, g, hh][i]) >>> 0);
  }
  return h.map((v) => v.toString(16).padStart(8, "0")).join("");
}

export async function verifyAdminCode(code) {
  const clean = normalizeAdminCode(code);
  if (!clean) return false;
  const message = "trap-town-admin-v44:" + clean;
  try {
    if (globalThis.crypto?.subtle) {
      const buf = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(message));
      const hex = [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, "0")).join("");
      return hex === ADMIN_CODE_HASH;
    }
  } catch { /* fall through to the pure-JS hash */ }
  return sha256HexSync(message) === ADMIN_CODE_HASH;
}

export function setAdminUnlocked(on) {
  try {
    if (on) window.sessionStorage.setItem(UNLOCK_KEY, "1");
    else window.sessionStorage.removeItem(UNLOCK_KEY);
  } catch { /* session storage unavailable */ }
}

export function isAdminUnlocked(nickname) {
  if (!isAdminNick(nickname)) return false;
  try { return window.sessionStorage.getItem(UNLOCK_KEY) === "1"; }
  catch { return false; }
}

/** Queue an admin jump: next run starts at this map+level, marked
 *  non-competitive. Consumed once by GameEngine. */
export function queueAdminStart(map, level) {
  try {
    window.sessionStorage.setItem(ADMIN_START_KEY, JSON.stringify({
      map: Math.min(10, Math.max(1, Math.floor(Number(map) || 1))),
      level: Math.min(10, Math.max(1, Math.floor(Number(level) || 1))),
    }));
  } catch { /* ignore */ }
}

let consumedAdminStart = null;
let consumedAdminStartAt = 0;

/** Peek at a queued admin jump WITHOUT consuming it (play route needs
 *  the map before GameEngine mounts; v47 QA found the route clamped
 *  the map to unlocked_map, so an admin jump to a locked map silently
 *  played Map 1's classic tasks). */
export function peekAdminStart(nickname) {
  if (!isAdminUnlocked(nickname)) return null;
  if (consumedAdminStart && Date.now() - consumedAdminStartAt < 30000) return consumedAdminStart;
  try {
    const parsed = JSON.parse(window.sessionStorage.getItem(ADMIN_START_KEY) || "null");
    if (!parsed) return null;
    return {
      map: Math.min(10, Math.max(1, Math.floor(Number(parsed?.map) || 1))),
      level: Math.min(10, Math.max(1, Math.floor(Number(parsed?.level) || 1))),
    };
  } catch { return null; }
}

export function consumeAdminStart(nickname) {
  if (!isAdminUnlocked(nickname)) return null;
  // v47 QA: GameEngine can remount (route key changes when the profile
  // finishes loading) — the first mount consumed the queue and the
  // remount silently started Map 1 Level 1. Cache the consumed jump
  // for this page load so every mount of the same run agrees.
  if (consumedAdminStart && Date.now() - consumedAdminStartAt < 30000) return consumedAdminStart;
  try {
    const raw = window.sessionStorage.getItem(ADMIN_START_KEY);
    window.sessionStorage.removeItem(ADMIN_START_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    consumedAdminStart = {
      map: Math.min(10, Math.max(1, Math.floor(Number(parsed?.map) || 1))),
      level: Math.min(10, Math.max(1, Math.floor(Number(parsed?.level) || 1))),
    };
    consumedAdminStartAt = Date.now();
    return consumedAdminStart;
  } catch { return null; }
}
