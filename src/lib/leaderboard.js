import { readStore, writeStore, newId } from "@/lib/storage";
export async function saveRun({ nickname, level, score, bestStreak, mode, runDate }) {
  const rows = readStore("leaderboard", []);
  const row = { id: newId(), nickname: nickname || "Anonymous", level: Math.max(0, Math.min(10, level|0)), score: Math.max(0, Math.min(20000, Math.round(score)||0)), best_streak: bestStreak, mode: mode || "classic", run_date: runDate };
  rows.push(row); writeStore("leaderboard", rows.slice(-200));
  return row;
}
/** Carry local leaderboard rows over to a new nickname after a rename,
 *  so the player's own runs stay highlighted under the new name. */
export function renameLeaderboardRows(oldNickname, newNickname) {
  if (!oldNickname || !newNickname || oldNickname === newNickname) return;
  const rows = readStore("leaderboard", []);
  if (!rows.some((r) => r.nickname === oldNickname)) return;
  writeStore("leaderboard",
    rows.map((r) => (r.nickname === oldNickname ? { ...r, nickname: newNickname } : r)));
}
export async function fetchTop(limit = 100) {
  // One row per player (their best run) — otherwise a single active
  // player fills the whole Top 20 with their own runs.
  const bestByNick = new Map();
  for (const row of readStore("leaderboard", [])) {
    const key = (row.nickname || "Anonymous").toLowerCase();
    const prev = bestByNick.get(key);
    if (!prev || row.level > prev.level || (row.level === prev.level && row.score > prev.score)) {
      bestByNick.set(key, row);
    }
  }
  return [...bestByNick.values()]
    .sort((a, b) => b.level - a.level || b.score - a.score)
    .slice(0, Math.min(limit, 20));
}
