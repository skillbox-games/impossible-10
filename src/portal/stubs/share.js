// Portal stub for "@/lib/share": no external game URL / invite / beat-me
// links on CrazyGames. Result text stays local and link-free.
export const GAME_URL = "";
export const GAME_TITLE = "TRAP TOWN 10 — Only 1% Beat Level 10";
export function emojiGrid(level = 0, won = false) {
  const filled = Math.max(0, Math.min(10, level));
  return "🟩".repeat(filled) + (won ? "" : "💀") + "⬛".repeat(Math.max(0, 10 - filled - (won ? 0 : 1)));
}
export function formatDuration(ms) {
  const s = Math.max(0, Math.round((ms || 0) / 1000));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
}
export function resultShareText({ level = 0, score = 0, won = false } = {}) {
  return won
    ? `I beat TRAP TOWN 10! Score ${score.toLocaleString("en-US")} 🏆`
    : `I reached Level ${level} in TRAP TOWN 10 — score ${score.toLocaleString("en-US")} 💀`;
}
export function splitShareLink(text) { return { text: text || "", url: "" }; }
export async function shareResult() { return { method: "none" }; }
export function validDateKey(v) { return /^\d{4}-\d{2}-\d{2}$/.test(v || ""); }
export function inviteUrl() { return ""; }
export function parseBeatTarget() { return null; }
export function currentBeatTarget() { return null; }
export function inviteText() { return ""; }
export const shareLinks = () => [];
export function dailyShareText({ level = 0, score = 0 } = {}) {
  return `TRAP TOWN 10 Daily: Level ${level}, score ${score.toLocaleString("en-US")}`;
}
