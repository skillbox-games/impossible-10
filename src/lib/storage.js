// Local on-device storage (no server). All game data lives in localStorage.
const PREFIX = "imp10_db_";
export function readStore(key, fallback) {
  try { const raw = window.localStorage.getItem(PREFIX + key); if (!raw) return fallback; const v = JSON.parse(raw);
    if (Array.isArray(fallback)) return Array.isArray(v) ? v : fallback;
    if (fallback && typeof fallback === "object") return v && typeof v === "object" && !Array.isArray(v) ? v : fallback;
    return v ?? fallback; }
  catch { return fallback; }
}
export function writeStore(key, value) {
  try { window.localStorage.setItem(PREFIX + key, JSON.stringify(value)); } catch { /* full/blocked */ }
}
export function newId() { return Math.random().toString(36).slice(2, 10) + Date.now().toString(36); }
