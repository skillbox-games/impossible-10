// v45 twists + v56 unique map games. Every map plays differently:
// Map 1 = classic 10 traps; Maps 2-10 = 90 unique tasks (lib/mapGames.js),
// no classic repeats, no task shared between maps.
import { mapGameDef, requiredSeconds } from "./mapGames.js";
export const MAP_TWISTS = [
  { map: 1, id: "classic", icon: "🌆" },
  { map: 2, id: "toxic", icon: "☣️" },
  { map: 3, id: "cryo", icon: "🏔️" },
  { map: 4, id: "mirage", icon: "🌵" },
  { map: 5, id: "gravity", icon: "🛰️" },
  { map: 6, id: "molten", icon: "🌋" },
  { map: 7, id: "glitch", icon: "👾" },
  { map: 8, id: "abyss", icon: "🦑" },
  { map: 9, id: "mirror", icon: "👑" },
  { map: 10, id: "doom", icon: "💀" },
];
export const twistFor = (map = 1) =>
  MAP_TWISTS[Math.min(10, Math.max(1, map || 1)) - 1];

// Every slot on maps 2-10 is a unique task; game id encodes kind+variant.
export const SLOT_GAMES = {};
for (let m = 2; m <= 10; m++) {
  for (let l = 1; l <= 10; l++) {
    const def = mapGameDef(m, l);
    SLOT_GAMES[`${m}-${l}`] = `${def.kind}:${def.variant}`;
  }
}
export const slotsForMap = (map) =>
  Object.entries(SLOT_GAMES)
    .filter(([k]) => Number(k.split("-")[0]) === map)
    .map(([k, game]) => ({ level: Number(k.split("-")[1]), game, def: mapGameDef(map, Number(k.split("-")[1])) }))
    .sort((a, b) => a.level - b.level);
export const slotGame = (map, level) => SLOT_GAMES[`${map}-${level}`] || null;

// Poison / heat / doom clock. v56 root fix: the clock can NEVER be
// shorter than the time the task itself legitimately needs + buffer.
// (Bug: Map 10 L1 target was 10.40s, doom clock killed at 7.02s, and
// the intro still said 5.00s — impossible by construction.)
const CLOCK_BASE = [9, 10, 19, 8, 14, 11, 15, 25, 23, 65];
export function twistClockSeconds(map, level) {
  if (map !== 2 && map !== 6 && map !== 10) return 0;
  const base = CLOCK_BASE[Math.min(10, Math.max(1, level)) - 1];
  const scaled = map === 2 ? base : map === 6 ? base * 0.85 : base * 0.78;
  const needed = requiredSeconds(map, level) + 3;
  return Math.ceil(Math.max(scaled, needed) * 10) / 10;
}
export const hasTwistClock = (map) => map === 2 || map === 6 || map === 10;

// Mirror (Map 9) flips glyph traps left-right. Text/number tasks and
// the boss stay readable — mirrored letters would be broken, not hard.
export const mirrorApplies = (map, level) => {
  if (map !== 9) return false;
  const def = mapGameDef(map, level);
  return def && ["reflex", "pairs", "count", "sort"].includes(def.kind);
};
