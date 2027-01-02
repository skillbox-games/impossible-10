// Simulated bot rivals. Scores drift upward during the day so ranks move.

export const BOTS = [
  { id: "turbo", nickname: "TurboGrandma", emoji: "👵", baseLevel: 8, baseScore: 3300, baseTrophies: 1450 },
  { id: "noscope", nickname: "xX_NoScope_Xx", emoji: "🎯", baseLevel: 9, baseScore: 4050, baseTrophies: 2100 },
  { id: "sloth", nickname: "SleepySloth99", emoji: "🦥", baseLevel: 5, baseScore: 1450, baseTrophies: 420 },
  { id: "toaster", nickname: "ToasterReflex", emoji: "🍞", baseLevel: 6, baseScore: 2050, baseTrophies: 760 },
  { id: "pixel", nickname: "PixelPete", emoji: "👾", baseLevel: 7, baseScore: 2550, baseTrophies: 980 },
  { id: "moon", nickname: "MoonBootMike", emoji: "🌙", baseLevel: 4, baseScore: 1150, baseTrophies: 260 },
  { id: "queen", nickname: "QuizQueen", emoji: "👑", baseLevel: 8, baseScore: 3150, baseTrophies: 1320 },
  { id: "larry", nickname: "LagSwitchLarry", emoji: "📡", baseLevel: 6, baseScore: 1900, baseTrophies: 610 },
];

export function botSnapshot(bot, now = new Date()) {
  const seconds = now.getHours() * 3600 + now.getMinutes() * 60 + now.getSeconds();
  const dayFactor = 0.55 + 0.45 * (seconds / 86400);
  const wobble = 1 + 0.03 * Math.sin((seconds / 2400) + bot.baseLevel);
  return {
    ...bot,
    id: `bot-${bot.id}`,
    score: Math.round(bot.baseScore * dayFactor * wobble),
    level: Math.max(1, Math.min(10, Math.round(bot.baseLevel * (0.62 + 0.38 * (seconds / 86400))))),
    isBot: true, trophies: Math.round((bot.baseTrophies||0)*dayFactor),
  };
}

export function botWeekSnapshot(bot, progress) {
  return {
    ...bot,
    id: `bot-${bot.id}`,
    score: Math.round(bot.baseScore * 4.2 * (0.35 + 0.65 * progress)),
    level: Math.max(1, Math.min(10, Math.round(bot.baseLevel * (0.7 + 0.3 * progress)))),
    isBot: true,
  };
}

export function mergeBots(entries, now = new Date()) {
  const bots = BOTS.map((b) => botSnapshot(b, now));
  return [...entries.map((e) => ({ ...e, isBot: false })), ...bots]
    .sort((a, b) => (b.level || 0) - (a.level || 0) || (b.score || 0) - (a.score || 0))
    .slice(0, 20);
}

export function mergeTournamentBots(entries, progress) {
  const bots = BOTS.map((b) => botWeekSnapshot(b, progress));
  return [...entries.map((e) => ({ ...e, isBot: false })), ...bots]
    .sort((a, b) => (b.score || 0) - (a.score || 0) || (b.level || 0) - (a.level || 0))
    .slice(0, 20);
}