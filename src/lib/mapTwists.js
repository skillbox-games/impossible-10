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
export const SLOT_GAMES = {
  "3-4": "tapOrder", // Cryo: tap the ice numbers in order
  "4-6": "arrowRush", // Desert: mirage arrows
  "5-3": "patternEcho", // Void: repeat the gravity pads
  "7-6": "arrowRush", // Glitch: arrows flip
  "8-4": "tapOrder", // Abyss: numbers in the dark
  "9-3": "patternEcho", // Golden: mirrored pads
  "10-6": "arrowRush", // Impossible: fastest arrows
};
export const slotGame = (map, level) => SLOT_GAMES[`${map}-${level}`] || null;

// Poison / heat clock caps (seconds per trap). Generous enough that a
// focused player finishes inside them, tight enough that dawdling on
// Toxic/Molten/Impossible actually kills the trap. Molten and Doom
// scale the same table down, so the clock itself gets harder per map.
const CLOCK_BASE = [9, 10, 19, 8, 14, 11, 15, 25, 23, 65];
export function twistClockSeconds(map, level) {
  const base = CLOCK_BASE[Math.min(10, Math.max(1, level)) - 1];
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
