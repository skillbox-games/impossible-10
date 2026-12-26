// Friends 1v1 challenges + groups/clans.
// Tries Supabase tables (see supabase-social.sql); falls back to local storage
// until those tables exist, so the feature works today on every device for
// link/code challenges. Coins only — no real money, ever.
import { supabase } from "./supabase";

const KEY = "imp10_social";
export function loadSocial() {
  try { const v=JSON.parse(window.localStorage.getItem(KEY)); return v&&typeof v==="object"&&!Array.isArray(v)?v:{}; } catch { return {}; }
}
export function saveSocial(patch) {
  const next = { ...loadSocial(), ...patch };
  try { window.localStorage.setItem(KEY, JSON.stringify(next)); } catch { /* ignore */ }
  return next;
}
// Unguessable codes (crypto RNG, 8 chars): a challenge code is a bearer
// token for a coin pot, so it must not be brute-forceable like the old
// 5-char Math.random code.
export const makeCode = (prefix) => {
  const alphabet = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";
  const bytes = new Uint8Array(8);
  try { window.crypto.getRandomValues(bytes); }
  catch { for (let i = 0; i < bytes.length; i++) bytes[i] = Math.floor(Math.random() * 256); }
  return prefix + "-" + [...bytes].map((b) => alphabet[b % alphabet.length]).join("");
};

// ---- Challenge single-use (device layer; server layer is the atomic
// open -> claimed -> played transition in supabase-security-v16.sql) ----
// A code is marked played the moment it is ACCEPTED, so quitting,
// reloading or re-opening the link can never replay it for another pot.
export function hasPlayedChallenge(code) {
  if (!code) return false;
  const list = loadSocial().playedChallenges;
  return Array.isArray(list) && list.includes(code);
}
export function markChallengePlayed(code) {
  if (!code || hasPlayedChallenge(code)) return;
  const list = Array.isArray(loadSocial().playedChallenges) ? loadSocial().playedChallenges : [];
  saveSocial({ playedChallenges: [...list, code].slice(-300) });
}

// ---- Referral anti-farm device markers ----
// These keys are deliberately NOT cleared by profile deletion/reset:
// one invite bonus per device, and a nickname used on this device can
// never be the "inviter" of a new profile on the same device (self-farm).
const DEVICE_NICKS_KEY = "imp10_device_nicks";
const REF_BONUS_KEY = "imp10_ref_bonus_device";
export function deviceNicknames() {
  try {
    const v = JSON.parse(window.localStorage.getItem(DEVICE_NICKS_KEY));
    return Array.isArray(v) ? v.filter((x) => typeof x === "string") : [];
  } catch { return []; }
}
export function rememberDeviceNickname(nick) {
  const clean = (nick || "").trim();
  if (!clean) return;
  const list = deviceNicknames();
  if (list.some((n) => n.toLowerCase() === clean.toLowerCase())) return;
  try { window.localStorage.setItem(DEVICE_NICKS_KEY, JSON.stringify([...list, clean].slice(-20))); } catch { /* ignore */ }
}
export function referralBonusClaimedOnDevice() {
  try { return Boolean(window.localStorage.getItem(REF_BONUS_KEY)); } catch { return false; }
}
export function markReferralBonusClaimedOnDevice(refNick) {
  try { window.localStorage.setItem(REF_BONUS_KEY, JSON.stringify({ ref: refNick || "", at: Date.now() })); } catch { /* ignore */ }
}

export async function cloudInsert(table, row, fallbackRow) {
  try {
    const { error } = await supabase.from(table).insert(row);
    if (!error) return true;
    if (fallbackRow) {
      const retry = await supabase.from(table).insert(fallbackRow);
      return !retry.error;
    }
    return false;
  } catch { return false; }
}
export async function cloudSelect(table, match) {
  try {
    const { data, error } = await supabase.from(table).select("*").match(match).limit(50);
    return error ? null : data;
  } catch { return null; }
}

/** Latest group messages, newest first from the server (the old
 *  unordered limit(50) froze chat at the first 50 messages forever). */
export async function fetchGroupMessages(code) {
  try {
    const { data, error } = await supabase.from("group_messages").select("*")
      .eq("group_code", code).order("created_at", { ascending: false }).limit(50);
    if (!error && Array.isArray(data)) return data.reverse();
  } catch { /* fall through */ }
  return cloudSelect("group_messages", { group_code: code });
}

/** Exact-code group lookup. Returns {code,name,emoji}, null when the
 *  group does not exist, or undefined when it cannot be verified
 *  (offline / pre-v21 without public select). */
export async function lookupGroup(code) {
  try {
    const rpc = await supabase.rpc("group_lookup", { p_code: code });
    if (!rpc.error) {
      const row = Array.isArray(rpc.data) ? rpc.data[0] : rpc.data;
      return row ? { code: row.code, name: String(row.name || "").slice(0, 40), emoji: String(row.emoji || "🏰").slice(0, 4) } : null;
    }
    if (["PGRST202", "42883"].includes(rpc.error.code) || /group_lookup/.test(rpc.error.message || "")) {
      const rows = await cloudSelect("groups", { code });
      if (rows === null) return undefined;
      const row = rows[0];
      return row ? { code: row.code, name: String(row.name || "").slice(0, 40), emoji: String(row.emoji || "🏰").slice(0, 4) } : null;
    }
    return undefined;
  } catch { return undefined; }
}

export function challengeLink(ch) {
  const p = new URLSearchParams({ ch: ch.code, from: ch.from, stake: ch.stake, target: ch.target });
  return `${window.location.origin}${window.location.pathname}#/friends?${p}`;
}
export function groupLink(group, nickname = "") {
  const ref = nickname ? `&ref=${encodeURIComponent(nickname)}` : "";
  return `${window.location.origin}${window.location.pathname}#/friends?group=${group.code}${ref}`;
}
