import { readStore, writeStore, newId } from "@/lib/storage";
export async function saveRun({ nickname, level, score, bestStreak, mode, runDate }) {
  const rows = readStore("leaderboard", []);
  const row = { id: newId(), nickname: nickname || "Anonymous", level, score, best_streak: bestStreak, mode: mode || "classic", run_date: runDate };
  rows.push(row); writeStore("leaderboard", rows.slice(-200));
  return row;
}
export async function fetchTop(limit = 100) {
  return readStore("leaderboard", []).slice().sort((a, b) => b.level - a.level || b.score - a.score).slice(0, Math.min(limit, 20));
}
