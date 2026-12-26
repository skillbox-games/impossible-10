import { base44 } from "@/api/base44Client";

export async function saveRun({ nickname, level, score, bestStreak, mode, runDate }) {
  return base44.entities.LeaderboardEntry.create({
    nickname: nickname || "Anonymous",
    level,
    score,
    best_streak: bestStreak,
    mode: mode || "classic",
    run_date: runDate,
  });
}

export async function fetchTop(limit = 100) {
  const page = await base44.entities.LeaderboardEntry.list({
    sort: "-level",
    limit,
  });
  const items = page.items || [];
  return items
    .sort((a, b) => b.level - a.level || b.score - a.score)
    .slice(0, 20);
}