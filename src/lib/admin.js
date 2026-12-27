// v43 owner admin panel. Gate: the registered owner nickname plus a
// secret code. Only the SHA-256 hash of the code lives in the bundle —
// never the code itself. The panel UI renders only for the owner
// nickname, so regular players see no button or hint. This is a
// client-side convenience gate (the coin economy is client-side too);
// it is not a server security boundary, and admin runs are marked
// non-competitive so they never submit tournament/challenge scores.
export const ADMIN_NICK = "Codeliad";
const ADMIN_CODE_HASH = "32dee1a6607feb7a7c18fa69ddaa922baea5c366e86686cbd45f16e91d049030";
const UNLOCK_KEY = "imp10_admin_unlocked";
export const ADMIN_START_KEY = "imp10_admin_start";

export function isAdminNick(nickname) {
  return String(nickname || "").trim().toLowerCase() === ADMIN_NICK.toLowerCase();
}

export async function verifyAdminCode(code) {
  const clean = String(code || "").trim().toUpperCase();
  if (!clean || !globalThis.crypto?.subtle) return false;
  const buf = await crypto.subtle.digest(
    "SHA-256",
    new TextEncoder().encode("trap-town-admin-v43:" + clean),
  );
  const hex = [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, "0")).join("");
  return hex === ADMIN_CODE_HASH;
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

export function consumeAdminStart(nickname) {
  if (!isAdminUnlocked(nickname)) return null;
  try {
    const raw = window.sessionStorage.getItem(ADMIN_START_KEY);
    window.sessionStorage.removeItem(ADMIN_START_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    return {
      map: Math.min(10, Math.max(1, Math.floor(Number(parsed?.map) || 1))),
      level: Math.min(10, Math.max(1, Math.floor(Number(parsed?.level) || 1))),
    };
  } catch { return null; }
}
