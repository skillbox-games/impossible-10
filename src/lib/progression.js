// Original trophy / rank ladder (inspired by the genre, no copied assets).
export const RANKS = [
  { min: 0, emoji: "🐣", en: "Trap Rookie", he: "טירון מלכודות", color: "#94a3b8" },
  { min: 50, emoji: "🥉", en: "Bronze Fox", he: "שועל ברונזה", color: "#d97706" },
  { min: 150, emoji: "🥈", en: "Silver Fox", he: "שועל כסף", color: "#cbd5e1" },
  { min: 300, emoji: "🥇", en: "Gold Fox", he: "שועל זהב", color: "#f59e0b" },
  { min: 500, emoji: "🔥", en: "Trap Hunter", he: "צייד מלכודות", color: "#f97316" },
  { min: 800, emoji: "💠", en: "Platinum Fox", he: "שועל פלטינה", color: "#22d3ee" },
  { min: 1200, emoji: "💎", en: "Diamond Fox", he: "שועל יהלום", color: "#818cf8" },
  { min: 1800, emoji: "👑", en: "Trap Royalty", he: "מלך המלכודות", color: "#e879f9" },
  { min: 2600, emoji: "🌟", en: "Mythic Fox", he: "שועל מיתי", color: "#facc15" },
  { min: 3600, emoji: "🚀", en: "Trap Master", he: "מאסטר מלכודות", color: "#38bdf8" },
  { min: 5000, emoji: "🏆", en: "Grand Champion", he: "אלוף על", color: "#fb7185" },
  { min: 7500, emoji: "🦊", en: "TRAP LEGEND", he: "אגדת טראפ", color: "#a78bfa" },
];
export function rankFor(trophies = 0) {
  const t = Math.max(0, Math.floor(Number(trophies) || 0));
  let cur = RANKS[0];
  for (const r of RANKS) if (t >= r.min) cur = r;
  const idx = RANKS.indexOf(cur);
  const next = RANKS[idx + 1] || null;
  return { ...cur, tier: idx + 1, next, toNext: next ? next.min - t : 0,
    progress: next ? Math.min(1, (t - cur.min) / (next.min - cur.min)) : 1 };
}
/** Trophies earned/lost per finished run. */
export function trophyDelta({ levelsPassed = 0, won = false, map = 1, botBeaten = false } = {}) {
  const lp = Math.max(0, Math.min(10, Math.floor(Number(levelsPassed) || 0)));
  const m = Math.max(1, Math.min(10, Math.floor(Number(map) || 1)));
  let d = won ? 10 + m * 2 : lp >= 8 ? 7 : lp >= 6 ? 4 : lp >= 4 ? 2 : lp >= 2 ? 0 : -2;
  if (botBeaten) d += 3;
  return d;
}
/** Rank-floor protection: a loss never drops you below your rank. */
export function applyTrophies(current = 0, delta = 0) {
  const cur = Math.max(0, Math.floor(Number(current) || 0));
  const floor = rankFor(cur).min;
  const next = Math.max(floor, cur + Math.floor(Number(delta) || 0));
  return { trophies: next, delta: next - cur, rankUp: rankFor(next).tier > rankFor(cur).tier };
}
