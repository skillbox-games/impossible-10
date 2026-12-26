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
export const makeCode = (prefix) =>
  prefix + "-" + Math.random().toString(36).slice(2, 7).toUpperCase();

export async function cloudInsert(table, row) {
  try {
    const { error } = await supabase.from(table).insert(row);
    return !error;
  } catch { return false; }
}
export async function cloudSelect(table, match) {
  try {
    const { data, error } = await supabase.from(table).select("*").match(match).limit(50);
    return error ? null : data;
  } catch { return null; }
}

export function challengeLink(ch) {
  const p = new URLSearchParams({ ch: ch.code, from: ch.from, stake: ch.stake, target: ch.target });
  return `${window.location.origin}${window.location.pathname}#/friends?${p}`;
}
export function groupLink(group) {
  return `${window.location.origin}${window.location.pathname}#/friends?group=${group.code}`;
}
