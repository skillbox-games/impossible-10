// 10 maps/worlds x 10 levels. Beat Level 10 of a map to unlock the next.
// v45: every map is its own visual world (scene/sky/deco) AND plays
// differently (see lib/mapTwists.js). Map screen + in-game background
// both use these, so no two maps look alike.
export const MAPS = [
  { n: 1, name: "Neon City", icon: "🌆", accent: "#00e58a", grad: "from-emerald-500/25 via-transparent to-cyan-500/20", tag: "Where the 99% live.", scene: "🌆🏙️🚕🌃", deco: ["🏢", "🚦", "🌃", "🚕"], sky: "linear-gradient(180deg,#052e22,#064e3b 45%,#0e7490)" },
  { n: 2, name: "Toxic Swamp", icon: "☣️", accent: "#a3e635", grad: "from-lime-500/25 via-transparent to-emerald-700/25", tag: "Faster. Slimier.", scene: "☣️🐸🌿🧪", deco: ["🐸", "🧪", "🌿", "🫧"], sky: "linear-gradient(180deg,#1a2e05,#365314 50%,#14532d)" },
  { n: 3, name: "Cryo Peaks", icon: "🏔️", accent: "#38bdf8", grad: "from-sky-400/25 via-transparent to-blue-700/25", tag: "Cold hands, colder timers.", scene: "🏔️❄️⛄🧊", deco: ["❄️", "⛄", "🧊", "🏔️"], sky: "linear-gradient(180deg,#082f49,#0369a1 50%,#7dd3fc)" },
  { n: 4, name: "Synthwave Desert", icon: "🌵", accent: "#f472b6", grad: "from-pink-500/25 via-transparent to-orange-500/20", tag: "The sun is a trap too.", scene: "🌵☀️🏜️🦂", deco: ["🌵", "☀️", "🦂", "🏜️"], sky: "linear-gradient(180deg,#500724,#9d174d 45%,#f97316)" },
  { n: 5, name: "Void Station", icon: "🛰️", accent: "#a855f7", grad: "from-purple-500/30 via-transparent to-indigo-700/25", tag: "Halfway to nowhere.", scene: "🛰️🚀🪐👽", deco: ["🚀", "🪐", "👽", "⭐"], sky: "linear-gradient(180deg,#0b0620,#2e1065 55%,#4c1d95)" },
  { n: 6, name: "Molten Core", icon: "🌋", accent: "#fb923c", grad: "from-orange-500/30 via-transparent to-red-700/25", tag: "Everything burns faster.", scene: "🌋🔥🌡️🐲", deco: ["🔥", "🌋", "🐲", "💥"], sky: "linear-gradient(180deg,#2a0a00,#7c2d12 50%,#dc2626)" },
  { n: 7, name: "Glitch Matrix", icon: "👾", accent: "#22d3ee", grad: "from-cyan-400/25 via-transparent to-fuchsia-600/25", tag: "Reality.exe has stopped.", scene: "👾💾🕹️📺", deco: ["👾", "💾", "🕹️", "⚡"], sky: "linear-gradient(180deg,#00131a,#164e63 45%,#701a75)" },
  { n: 8, name: "Abyss Trench", icon: "🦑", accent: "#818cf8", grad: "from-indigo-500/30 via-transparent to-slate-800/40", tag: "No light. No mercy.", scene: "🦑🐙🌊🪼", deco: ["🦑", "🐙", "🪼", "🌊"], sky: "linear-gradient(180deg,#020617,#172554 55%,#1e3a8a)" },
  { n: 9, name: "Golden Hell", icon: "👑", accent: "#fbbf24", grad: "from-amber-400/30 via-transparent to-red-600/25", tag: "Rich in pain.", scene: "👑💎🏆🪙", deco: ["👑", "💎", "🏆", "🪙"], sky: "linear-gradient(180deg,#2a1a00,#92400e 50%,#b45309)" },
  { n: 10, name: "THE IMPOSSIBLE", icon: "💀", accent: "#f43f5e", grad: "from-rose-600/35 via-transparent to-black/40", tag: "Nobody finishes this. Prove us wrong.", scene: "💀☠️🩸⚰️", deco: ["💀", "☠️", "🩸", "⚰️"], sky: "linear-gradient(180deg,#000000,#450a0a 55%,#881337)" },
];
export const mapMeta = (n) => MAPS[Math.min(10, Math.max(1, n || 1)) - 1];
// Difficulty scaler: m=1 is current hard baseline, m=10 is brutal.
export const diff = (map = 1) => {
  const m = Math.min(10, Math.max(1, map || 1));
  const k = m - 1;
  return {
    m, k,
    time: (base, per, min) => Math.max(min, base - k * per),
    count: (base, per = 0.5, max = 99) => Math.min(max, base + Math.floor(k * per)),
  };
};
// 10 invite tiers summing to exactly 8,000 coins total.
export const INVITE_TIERS = [200, 300, 400, 500, 600, 800, 1000, 1200, 1400, 1600];
export const WHEEL_PRIZES = [
  { label: "50 🪙", coins: 50, weight: 30 },
  { label: "100 🪙", coins: 100, weight: 24 },
  { label: "❤️ Heart", extra_lives: 1, weight: 14 },
  { label: "250 🪙", coins: 250, weight: 12 },
  { label: "3 💎", gems: 3, weight: 8 },
  { label: "500 🪙", coins: 500, weight: 6 },
  { label: "10 💎", gems: 10, weight: 3 },
  { label: "🎨 Skin", skin: true, weight: 2 },
  { label: "1000 🪙", coins: 1000, weight: 1 },
];
