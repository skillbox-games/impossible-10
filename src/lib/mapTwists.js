// v45: every map plays DIFFERENTLY (owner 27.12: "כל מפה שונה").
// Before v45 the 10 maps were the same 10 traps, only faster. Now each
// map has a real rule twist that changes how the traps play, plus new
// mini-games in specific slots on advanced maps. Map 1 stays the
// familiar baseline. Difficulty also rises map by map (each level's
// own scaler) and Level 10 is the hardest trap of every map — on
// Map 10 it is tightened further in Level10Boss.
//
// twist ids drive the wrapper effects in GameEngine + index.css:
//   classic  no twist (baseline)
//   toxic    poison clock: finish each trap before the poison fills
//   cryo     frost overlay + the whole trap slides on ice
//   mirage   heat shimmer: periodic blur / hue pulses
//   gravity  the trap drifts and tilts in zero gravity
//   molten   heat clock: poison clock, but shorter, with embers
//   glitch   screen glitches: jumps + invert flashes
//   abyss    darkness: only a spotlight around your finger is lit
//   mirror   the trap is mirrored left-right (typing levels exempt)
//   doom     Map 10 combo: darkness + glitch + drift + heat clock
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

// New mini-games that replace a classic trap in specific map slots.
// Key: `${map}-${level}` -> game id. Everything else stays classic.
// v46: at least THREE truly-different tasks on every map 2-10
// (owner: v45 still felt like "only design changed" — one slot per
// map was not enough, and Maps 2/6 had none). Level 9 (backwards
// typing) and Level 10 (boss) stay classic on every map.
export const SLOT_GAMES = {
  // Map 2 Toxic: match the vials, count the bubbles, sort the frogs
  "2-3": "pairs", "2-5": "count", "2-7": "sort",
  // Map 3 Cryo: sort snowballs, ice numbers, crystal pairs
  "3-2": "sort", "3-4": "tapOrder", "3-7": "pairs",
  // Map 4 Desert: count suns, mirage arrows, cactus pattern
  "4-3": "count", "4-6": "arrowRush", "4-8": "next",
  // Map 5 Void: pattern pads, gravity balance, planet pairs
  "5-3": "patternEcho", "5-5": "balance", "5-8": "pairs",
  // Map 6 Molten: whack embers, count sparks, lava pattern
  "6-2": "whack", "6-4": "count", "6-7": "next",
  // Map 7 Glitch: broken pattern, whack, flipped arrows, balance
  "7-3": "next", "7-5": "whack", "7-6": "arrowRush", "7-8": "balance",
  // Map 8 Abyss: pairs in the dark, dark numbers, count lights
  "8-2": "pairs", "8-4": "tapOrder", "8-7": "count",
  // Map 9 Mirror: mirrored pads, sort gold, golden pattern
  "9-3": "patternEcho", "9-5": "sort", "9-8": "next",
  // Map 10 Doom: count, balance, fastest arrows, doom pairs
  "10-2": "count", "10-5": "balance", "10-6": "arrowRush", "10-8": "pairs",
};
export const slotsForMap = (map) =>
  Object.entries(SLOT_GAMES)
    .filter(([k]) => Number(k.split("-")[0]) === map)
    .map(([k, game]) => ({ level: Number(k.split("-")[1]), game }))
    .sort((a, b) => a.level - b.level);
export const slotGame = (map, level) => SLOT_GAMES[`${map}-${level}`] || null;

// Poison / heat clock caps (seconds per trap). Generous enough that a
// focused player finishes inside them, tight enough that dawdling on
// Toxic/Molten/Impossible actually kills the trap. Molten and Doom
// scale the same table down, so the clock itself gets harder per map.
const CLOCK_BASE = [9, 10, 19, 8, 14, 11, 15, 25, 23, 65];
// A slot mini-game needs its own minimum time or the poison/heat
// clock would make it literally impossible (v46 check).
const SLOT_CLOCK_MIN = {
  pairs: 30, count: 24, sort: 16, next: 27, balance: 22,
  whack: 24, tapOrder: 15, patternEcho: 24, arrowRush: 14,
};
export function twistClockSeconds(map, level) {
  const slot = SLOT_GAMES[`${map}-${level}`];
  const base = Math.max(
    CLOCK_BASE[Math.min(10, Math.max(1, level)) - 1],
    slot ? SLOT_CLOCK_MIN[slot] || 0 : 0,
  );
  if (map === 2) return base; // toxic poison
  if (map === 6) return Math.round(base * 0.85 * 10) / 10; // molten heat
  if (map === 10) return Math.round(base * 0.78 * 10) / 10; // doom heat
  return 0; // no clock on other maps
}
export const hasTwistClock = (map) => map === 2 || map === 6 || map === 10;

// Mirror (Map 9) flips the trap left-right, except typing levels
// (3 pattern pads are fine mirrored; 9 backwards typing and the
// Level 10 boss stay readable so the twist is hard, not broken).
export const mirrorApplies = (map, level) => map === 9 && level !== 9 && level !== 10;
