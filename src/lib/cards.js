// Battle Cards — collect, equip up to 3, duplicates upgrade level (max 5).
export const RARITIES = {
  common: { label: "Common", color: "#e5e7eb", frame: "linear-gradient(160deg,#ffffff,#cbd5e1 55%,#94a3b8)", art: "linear-gradient(180deg,#bae6fd,#e0f2fe)", glow: "rgba(203,213,225,.5)", stars: 1, weight: 55 },
  rare: { label: "Rare", color: "#38bdf8", frame: "linear-gradient(160deg,#e0f2fe,#38bdf8 55%,#0369a1)", art: "linear-gradient(180deg,#1d4ed8,#38bdf8)", glow: "rgba(56,189,248,.65)", stars: 2, weight: 27 },
  epic: { label: "Epic", color: "#c084fc", frame: "linear-gradient(160deg,#f5d0fe,#a855f7 55%,#6b21a8)", art: "linear-gradient(180deg,#581c87,#c084fc)", glow: "rgba(192,132,252,.75)", stars: 3, weight: 12 },
  legendary: { label: "Legendary", color: "#fbbf24", frame: "linear-gradient(160deg,#fef3c7,#f59e0b 55%,#92400e)", art: "linear-gradient(180deg,#7c2d12,#f59e0b)", glow: "rgba(251,191,36,.85)", stars: 4, weight: 4.5 },
  mythic: { label: "MYTHIC", color: "#67e8f9", frame: "linear-gradient(160deg,#a5f3fc,#e879f9 45%,#fbbf24 75%,#67e8f9)", art: "linear-gradient(180deg,#0f172a,#7c3aed 60%,#db2777)", glow: "rgba(103,232,249,.95)", stars: 5, weight: 1.5 },
};

export const CARDS = [
  { id: "heart1", name: "Extra Heart", emoji: "❤️", rarity: "common", effect: "heart", desc: "+1 heart every run" },
  { id: "coin1", name: "Coin Magnet", emoji: "🧲", rarity: "common", effect: "coins", desc: "+25% coins from levels" },
  { id: "clock1", name: "Slow Clock", emoji: "🐌", rarity: "common", effect: "freeze", desc: "+3s on timed levels" },
  { id: "shield1", name: "Bubble Shield", emoji: "🫧", rarity: "rare", effect: "shield", desc: "First fail costs no heart" },
  { id: "coin2", name: "Gold Rush", emoji: "💰", rarity: "rare", effect: "coins2", desc: "+60% coins from levels" },
  { id: "freeze2", name: "Time Freeze", emoji: "❄️", rarity: "rare", effect: "freeze2", desc: "+6s on timed levels" },
  { id: "skip1", name: "Trap Skipper", emoji: "🪂", rarity: "epic", effect: "skip", desc: "1 free level skip per run" },
  { id: "revive1", name: "Phoenix Feather", emoji: "🪶", rarity: "epic", effect: "revive", desc: "Revive once with 1 heart" },
  { id: "steal1", name: "Coin Pirate", emoji: "🏴‍☠️", rarity: "epic", effect: "steal", desc: "Win a friend battle: steal +50% coins" },
  { id: "group1", name: "Team Banner", emoji: "🚩", rarity: "rare", effect: "group", desc: "In a group: +40% coins" },
  { id: "heart2", name: "Dragon Heart", emoji: "🐉", rarity: "legendary", effect: "heart2", desc: "+2 hearts every run" },
  { id: "coin3", name: "Midas Touch", emoji: "👑", rarity: "legendary", effect: "coins3", desc: "DOUBLE coins from levels" },
  { id: "shield2", name: "Titan Shield", emoji: "🛡️", rarity: "legendary", effect: "shield2", desc: "First 2 fails cost no heart" },
  { id: "god1", name: "IMPOSSIBLE Crown", emoji: "🌌", rarity: "mythic", effect: "god", desc: "+2 hearts, double coins, +6s" },
  { id: "steal2", name: "Shadow Thief", emoji: "🥷", rarity: "mythic", effect: "steal2", desc: "Win a friend battle: steal +150% coins" },
];
export const CARD_INDEX = Object.fromEntries(CARDS.map((c) => [c.id, c]));

export const PACKS = [
  { id: "pack_basic", name: "Starter Pack", emoji: "🎴", cards: 3, price: 600, currency: "coins", desc: "3 cards · mostly Common/Rare" },
  { id: "pack_pro", name: "Pro Pack", emoji: "🔮", cards: 3, price: 2500, currency: "coins", desc: "3 cards · 1 guaranteed Rare+" },
  { id: "pack_mythic", name: "MYTHIC Pack", emoji: "🌌", cards: 3, price: 40, currency: "gems", desc: "3 cards · 1 guaranteed Epic+, Mythic chance ×4" },
];

export function rollPack(pack) {
  const out = [];
  for (let i = 0; i < pack.cards; i++) {
    let weights = { ...Object.fromEntries(Object.entries(RARITIES).map(([k, v]) => [k, v.weight])) };
    if (pack.id === "pack_pro" && i === 0) weights = { rare: 60, epic: 28, legendary: 9, mythic: 3 };
    if (pack.id === "pack_mythic") weights = i === 0
      ? { epic: 70, legendary: 22, mythic: 8 }
      : { common: 20, rare: 35, epic: 30, legendary: 10, mythic: 5 };
    const total = Object.values(weights).reduce((a, b) => a + b, 0);
    let r = Math.random() * total; let rarity = "common";
    for (const [k, w] of Object.entries(weights)) { r -= w; if (r <= 0) { rarity = k; break; } }
    const pool = CARDS.filter((c) => c.rarity === rarity);
    out.push(pool[Math.floor(Math.random() * pool.length)].id);
  }
  return out;
}

// Aggregate effects of equipped cards; level scales power slightly.
export function cardEffects(profile) {
  const fx = { hearts: 0, shields: 0, freezeSecs: 0, coinMult: 1, revive: 0, freeSkips: 0, stealPct: 0, groupMult: 1 };
  for (const id of profile?.equipped_cards || []) {
    const card = CARD_INDEX[id]; if (!card) continue;
    const lvl = Math.min(5, profile?.cards?.[id] || 1);
    const bonus = 1 + (lvl - 1) * 0.15;
    switch (card.effect) {
      case "heart": fx.hearts += 1; break;
      case "heart2": fx.hearts += 2; break;
      case "shield": fx.shields += 1; break;
      case "shield2": fx.shields += 2; break;
      case "freeze": fx.freezeSecs += Math.round(3 * bonus); break;
      case "freeze2": fx.freezeSecs += Math.round(6 * bonus); break;
      case "coins": fx.coinMult += 0.25 * bonus; break;
      case "coins2": fx.coinMult += 0.6 * bonus; break;
      case "coins3": fx.coinMult += 1 * bonus; break;
      case "skip": fx.freeSkips += 1; break;
      case "revive": fx.revive += 1; break;
      case "steal": fx.stealPct += 50; break;
      case "steal2": fx.stealPct += 150; break;
      case "group": fx.groupMult += 0.4 * bonus; break;
      case "god": fx.hearts += 2; fx.coinMult += 1; fx.freezeSecs += 6; break;
      default: break;
    }
  }
  return fx;
}
