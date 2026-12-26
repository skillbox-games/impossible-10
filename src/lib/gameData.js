// Static content for TRAP TOWN 10 — levels, roasts, ranks, facts.

export const LEVEL_META = [
  { n: 1, name: "Perfect Timing", tag: "5.00 ±0.15 — brutal", icon: "⏱", timed: false, hint: false },
  { n: 2, name: "Stroop Trap", tag: "Say the ink, not the word", icon: "🎨", timed: true, hint: false },
  { n: 3, name: "Memory Code", tag: "7 digits, 2.5s", icon: "🔢", timed: true, hint: true },
  { n: 4, name: "Missing Shape", tag: "Spot what never appeared", icon: "🔺", timed: true, hint: true },
  { n: 5, name: "Catch the Star", tag: "Tap ⭐, never 💣", icon: "⭐", timed: true, hint: false },
  { n: 6, name: "Green Light", tag: "One wrong tap = doom", icon: "🟢", timed: false, hint: false },
  { n: 7, name: "Odd Emoji", tag: "Find the imposter", icon: "👀", timed: true, hint: false },
  { n: 8, name: "Secret Number", tag: "5 numbers · 2 clues · 1 wrong = death", icon: "🎯", timed: true, hint: true },
  { n: 9, name: "Backwards", tag: "Spell it in reverse", icon: "🔁", timed: true, hint: true },
  { n: 10, name: "FINAL BOSS", tag: "5 phases · timing · memory · reflex · reverse", icon: "💀", timed: true, hint: false },
];

export const FAIL_ROASTS = [
  "Level {n}? My grandma did better. And she's a toaster.",
  "That was so close... to being embarrassing.",
  "You panicked. It showed. It was recorded.",
  "The button was right there. RIGHT THERE.",
  "Your thumbs have filed a complaint against you.",
  "1% beat Level 10. You're in the other 99%. Loudly.",
  "I've seen loading screens with better reflexes.",
  "Somewhere, a potato just felt superior.",
  "Level {n} sends its regards. And its laughter.",
  "That was a strategy. A bad one, but a strategy.",
  "You had ONE job. Well. Two, if you count breathing.",
  "The trap worked. You were the trap.",
  "Bold move. Wrong move. But bold.",
  "You blinked, didn't you? Amateur.",
  "Skill issue detected. Confidence intact. Interesting.",
];

export const LEVEL_ROASTS = {
  1: "Five seconds. It's literally five seconds. Count with me.",
  2: "The word says RED. The ink says otherwise. The ink wins.",
  3: "Six digits. You remembered four. Which four? Unclear.",
  4: "It was never there. You saw it anyway. That's called imagination.",
  5: "A bomb. You tapped a BOMB. The stars were right there.",
  6: "You tapped early. You always tap early. We knew.",
  7: "The odd one was RIGHT THERE. So were the other 63.",
  8: "Higher. Lower. Turns out: neither. Nice.",
  9: "Backwards is hard. So is forward, apparently.",
  10: "The boss ate you. The boss is a screen. Think about that.",
};

export const RANKS = [
  { min: 10, title: "IMPOSSIBLE BEATEN", sub: "You are the 1%. Screenshot this.", color: "text-emerald-300" },
  { min: 9, title: "Almost Legendary", sub: "One level from eternal glory.", color: "text-cyan-300" },
  { min: 7, title: "Chaos Gremlin", sub: "Dangerous. Unpredictable. Slightly sweaty.", color: "text-fuchsia-300" },
  { min: 5, title: "Half Human", sub: "Halfway. Fully terrified.", color: "text-amber-300" },
  { min: 3, title: "Button Masher", sub: "Effort: 10. Aim: 3.", color: "text-orange-300" },
  { min: 1, title: "Certified Potato", sub: "Respectfully, a root vegetable.", color: "text-lime-300" },
  { min: 0, title: "Warm-Up Casualty", sub: "You didn't even reach Level 1.", color: "text-rose-300" },
];

export function rankFor(level) {
  return RANKS.find((r) => level >= r.min) || RANKS[RANKS.length - 1];
}

export function roastFor(level, seedIndex = 0) {
  const base = FAIL_ROASTS[seedIndex % FAIL_ROASTS.length];
  return base.replace("{n}", String(level));
}

export function levelRoast(level) {
  return LEVEL_ROASTS[level] || "That one hurt to watch.";
}

// Stroop palette: label shown, ink color used
export const STROOP_COLORS = [
  { name: "RED", hex: "#ff2d55" },
  { name: "BLUE", hex: "#29b6ff" },
  { name: "GREEN", hex: "#1dff7a" },
  { name: "YELLOW", hex: "#ffe600" },
];

export const SHAPES = [
  { id: "circle", glyph: "●" },
  { id: "square", glyph: "■" },
  { id: "triangle", glyph: "▲" },
  { id: "star", glyph: "★" },
  { id: "diamond", glyph: "◆" },
  { id: "heart", glyph: "♥" },
  { id: "cross", glyph: "✚" },
  { id: "moon", glyph: "☾" },
];

export const EMOJI_POOL = ["🐶", "🐱", "🐭", "🐹", "🐰", "🦊", "🐻", "🐼", "🐨", "🐯", "🦁", "🐮", "🐷", "🐸", "🐵", "🐔", "🐧", "🦆", "🦉", "🦄", "🐝", "🦋", "🐢", "🐙"];

export const EMOJI_PAIRS = [
  ["😀", "😃"], ["🐶", "🐕"], ["🍎", "🍏"], ["🌕", "🌖"], ["😺", "😸"],
  ["⭐", "🌟"], ["🔵", "🔷"], ["❤️", "🧡"], ["🐻", "🐨"], ["🌲", "🌳"],
  ["⚡", "✨"], ["🎈", "🎀"], ["🔴", "🟠"], ["😎", "🤑"], ["🍕", "🥧"],
];

export const BACKWARDS_WORDS = [
  "IMPOSSIBLE", "VICTORY", "SURVIVE", "LEGENDARY", "CHAMPION", "NIGHTMARE",
  "DANGEROUS", "REFLEXES", "TOURNAMENT", "UNSTOPPABLE", "ווידיפידיהסבק",
];

// Kid-friendly word tiers: short & simple on early maps, brutal later.
export const BACKWARDS_EASY = ["ווידיפידיהסבק", "CAT", "DOG", "SUN", "STAR", "MOON", "FISH", "CAKE", "BALL", "HERO", "KING"];
export const BACKWARDS_MEDIUM = ["ווידיפידיהסבק", "TIGER", "ROBOT", "PIZZA", "MAGIC", "SUPER", "HAPPY", "DANCE", "POWER", "STORM", "BRAVE"];
export function backwardsWordsForMap(map = 1, lang = "en") {
  const pool = map <= 3 ? BACKWARDS_EASY : map <= 6 ? BACKWARDS_MEDIUM : BACKWARDS_WORDS;
  // Owner Hebrew word only for Hebrew players (others have no Hebrew keyboard).
  return lang === "he" ? pool : pool.filter((w) => /^[A-Z]+$/.test(w));
}

export const HIGHER_LOWER_FACTS = [
  { label: "Population of Iceland", value: 390000, unit: "people", display: (v) => `${Math.round(v / 1000)}k` },
  { label: "Eiffel Tower height", value: 330, unit: "meters", display: (v) => `${Math.round(v)} m` },
  { label: "A blue whale's heart (kg)", value: 180, unit: "kg", display: (v) => `${Math.round(v)} kg` },
  { label: "Days in a leap year", value: 366, unit: "days", display: (v) => `${Math.round(v)}` },
  { label: "Population of Malta", value: 540000, unit: "people", display: (v) => `${Math.round(v / 1000)}k` },
  { label: "Burj Khalifa height", value: 828, unit: "meters", display: (v) => `${Math.round(v)} m` },
  { label: "Bones in an adult human", value: 206, unit: "bones", display: (v) => `${Math.round(v)}` },
  { label: "Number of countries in the world", value: 195, unit: "countries", display: (v) => `${Math.round(v)}` },
  { label: "Top speed of a cheetah (km/h)", value: 112, unit: "km/h", display: (v) => `${Math.round(v)}` },
  { label: "Population of Tokyo (millions)", value: 14, unit: "million", display: (v) => `${Math.round(v)}M` },
  { label: "Year the first iPhone launched", value: 2007, unit: "year", display: (v) => `${Math.round(v)}` },
  { label: "Height of Mount Everest", value: 8849, unit: "meters", display: (v) => `${v.toLocaleString("en-US")} m` },
  { label: "Days in a full year on Mars", value: 687, unit: "days", display: (v) => `${Math.round(v)}` },
  { label: "Average human body temperature (°C)", value: 37, unit: "°C", display: (v) => `${Math.round(v)}°C` },
  { label: "Spiders species known to science (thousands)", value: 48000, unit: "species", display: (v) => `${Math.round(v / 1000)}k` },
  { label: "Length of the Amazon river (km)", value: 6400, unit: "km", display: (v) => `${v.toLocaleString("en-US")} km` },
  { label: "Population of Mars (verified)", value: 0, unit: "people", display: () => "0" },
  { label: "Speed of light (thousand km/s)", value: 300, unit: "k km/s", display: (v) => `${Math.round(v)}k km/s` },
  { label: "Time for light to reach Earth from the Sun (minutes)", value: 8, unit: "minutes", display: (v) => `${Math.round(v)} min` },
  { label: "Number of keys on a standard piano", value: 88, unit: "keys", display: (v) => `${Math.round(v)}` },
];

export const PREMIUM_PERKS = [
  { title: "Endless Mode", desc: "Survive infinite levels until your brain taps out." },
  { title: "Ghost Replay", desc: "Watch exactly where your reflexes betrayed you." },
  { title: "Custom Roasts", desc: "Let your friends insult you. Legally." },
  { title: "Ad-Free Glory", desc: "Pure, uninterrupted suffering." },
];

export const NICK_KEY = "imp10_nickname";
export const BEST_KEY = "imp10_best";