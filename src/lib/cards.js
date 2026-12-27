// Battle Cards — collect copies, equip up to 3. Cards are consumable:
// profile.cards[id] is the number of copies owned (max 5 per card), and
// each equipped copy is used up by exactly ONE run. Starting a run
// consumes one copy of every equipped card; a card whose copies reach
// zero is removed from the inventory and unequipped. Duplicates from
// packs are extra uses, not a level — every copy has the same effect.
export const RARITIES = {
  common: { label: "Common", color: "#e5e7eb", frame: "linear-gradient(160deg,#ffffff,#cbd5e1 55%,#94a3b8)", art: "linear-gradient(180deg,#bae6fd,#e0f2fe)", glow: "rgba(203,213,225,.5)", stars: 1, weight: 55 },
  rare: { label: "Rare", color: "#38bdf8", frame: "linear-gradient(160deg,#e0f2fe,#38bdf8 55%,#0369a1)", art: "linear-gradient(180deg,#1d4ed8,#38bdf8)", glow: "rgba(56,189,248,.65)", stars: 2, weight: 27 },
  epic: { label: "Epic", color: "#c084fc", frame: "linear-gradient(160deg,#f5d0fe,#a855f7 55%,#6b21a8)", art: "linear-gradient(180deg,#581c87,#c084fc)", glow: "rgba(192,132,252,.75)", stars: 3, weight: 12 },
  legendary: { label: "Legendary", color: "#fbbf24", frame: "linear-gradient(160deg,#fef3c7,#f59e0b 55%,#92400e)", art: "linear-gradient(180deg,#7c2d12,#f59e0b)", glow: "rgba(251,191,36,.85)", stars: 4, weight: 4.5 },
  mythic: { label: "MYTHIC", color: "#67e8f9", frame: "linear-gradient(160deg,#a5f3fc,#e879f9 45%,#fbbf24 75%,#67e8f9)", art: "linear-gradient(180deg,#0f172a,#7c3aed 60%,#db2777)", glow: "rgba(103,232,249,.95)", stars: 5, weight: 1.5 },
};

export const CARDS = [
  { id: "heart1", name: "Extra Heart", emoji: "❤️", rarity: "common", effect: "heart", desc: "+1 heart this run" },
  { id: "coin1", name: "Coin Magnet", emoji: "🧲", rarity: "common", effect: "coins", desc: "+25% coins from levels" },
  { id: "clock1", name: "Slow Clock", emoji: "🐌", rarity: "common", effect: "freeze", desc: "+3s on timed levels" },
  { id: "shield1", name: "Bubble Shield", emoji: "🫧", rarity: "rare", effect: "shield", desc: "First fail costs no heart" },
  { id: "coin2", name: "Gold Rush", emoji: "💰", rarity: "rare", effect: "coins2", desc: "+60% coins from levels" },
  { id: "freeze2", name: "Time Freeze", emoji: "❄️", rarity: "rare", effect: "freeze2", desc: "+6s on timed levels" },
  { id: "skip1", name: "Trap Skipper", emoji: "🪂", rarity: "epic", effect: "skip", desc: "1 free level skip this run" },
  { id: "revive1", name: "Phoenix Feather", emoji: "🪶", rarity: "epic", effect: "revive", desc: "Revive once with 1 heart" },
  { id: "steal1", name: "Coin Pirate", emoji: "🏴‍☠️", rarity: "epic", effect: "steal", desc: "Win a friend battle: steal +50% coins" },
  { id: "group1", name: "Team Banner", emoji: "🚩", rarity: "rare", effect: "group", desc: "In a group: +40% coins" },
  { id: "heart2", name: "Dragon Heart", emoji: "🐉", rarity: "legendary", effect: "heart2", desc: "+2 hearts this run" },
  { id: "coin3", name: "Midas Touch", emoji: "👑", rarity: "legendary", effect: "coins3", desc: "DOUBLE coins from levels" },
  { id: "shield2", name: "Titan Shield", emoji: "🛡️", rarity: "legendary", effect: "shield2", desc: "First 2 fails cost no heart" },
  { id: "god1", name: "IMPOSSIBLE Crown", emoji: "🌌", rarity: "mythic", effect: "god", desc: "+2 hearts, double coins, +6s" },
  { id: "steal2", name: "Shadow Thief", emoji: "🥷", rarity: "mythic", effect: "steal2", desc: "Win a friend battle: steal +150% coins" },
];
export const CARD_INDEX = Object.fromEntries(CARDS.map((c) => [c.id, c]));

// Inventory cap per card: at most this many copies (uses) can be held.
// A pack copy drawn while already full converts to coins instead.
export const MAX_CARD_COPIES = 5;
const COPY_REFUND = { common: 40, rare: 90, epic: 200, legendary: 450, mythic: 1000 };

/** Add drawn copies to an inventory map. Pure: returns the next map and
 *  the coin refund for copies drawn while that card was already full.
 *  Unknown ids are ignored; counts are clamped to the cap. */
export function addCardCopies(cards, ids) {
  const next = { ...(cards || {}) };
  let refund = 0;
  for (const id of ids || []) {
    const card = CARD_INDEX[id];
    if (!card) continue;
    const held = Math.min(MAX_CARD_COPIES, Math.max(0, Math.floor(Number(next[id]) || 0)));
    if (held >= MAX_CARD_COPIES) refund += COPY_REFUND[card.rarity] || 40;
    else next[id] = held + 1;
  }
  return { cards: next, refund };
}

/** Consume one copy of every equipped card for a single run. Pure:
 *  returns { cards, equipped_cards, consumed } where consumed lists the
 *  card ids actually spent. A card spent down to zero is deleted from
 *  the inventory and unequipped; a card with copies left stays equipped
 *  for the next run (which will spend the next copy). Equipped ids that
 *  are unknown, duplicated, or out of copies spend nothing and are
 *  dropped from the deck. Unequipped cards are never touched. */
export function consumeEquippedCards(profile) {
  const cards = { ...(profile?.cards || {}) };
  const equipped = [];
  const consumed = [];
  for (const id of profile?.equipped_cards || []) {
    if (equipped.includes(id) || consumed.includes(id)) continue;
    if (!CARD_INDEX[id]) continue;
    const held = Math.floor(Number(cards[id]) || 0);
    if (held < 1) { delete cards[id]; continue; }
    consumed.push(id);
    if (held - 1 < 1) delete cards[id];
    else { cards[id] = held - 1; equipped.push(id); }
    if (consumed.length >= 3) break;
  }
  return { cards, equipped_cards: equipped, consumed };
}

export const PACKS = [
  { id: "pack_basic", name: "Starter Pack", emoji: "🎴", cards: 3, price: 4000, currency: "coins", desc: "3 cards · mostly Common/Rare" },
  { id: "pack_pro", name: "Pro Pack", emoji: "🔮", cards: 3, price: 10000, currency: "coins", desc: "3 cards · 1 guaranteed Rare+" },
  { id: "pack_mythic", name: "MYTHIC Pack", emoji: "🌌", cards: 3, price: 60, currency: "gems", desc: "3 cards · 1 guaranteed Epic+, Mythic chance ×4" },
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

// Aggregate effects of the equipped cards for ONE run. Every copy has
// the same flat effect (copies are uses, not power), and an equipped id
// with no copies left grants nothing. Callers snapshot this at run
// start, before consumeEquippedCards spends the copies, so the effect
// lasts the whole run even when the last copy is spent.
export function cardEffects(profile) {
  const fx = { hearts: 0, shields: 0, freezeSecs: 0, coinMult: 1, revive: 0, freeSkips: 0, stealPct: 0, groupMult: 1 };
  const seen = new Set();
  for (const id of profile?.equipped_cards || []) {
    const card = CARD_INDEX[id];
    if (!card || seen.has(id)) continue;
    seen.add(id);
    if (!(Math.floor(Number(profile?.cards?.[id]) || 0) >= 1)) continue;
    switch (card.effect) {
      case "heart": fx.hearts += 1; break;
      case "heart2": fx.hearts += 2; break;
      case "shield": fx.shields += 1; break;
      case "shield2": fx.shields += 2; break;
      case "freeze": fx.freezeSecs += 3; break;
      case "freeze2": fx.freezeSecs += 6; break;
      case "coins": fx.coinMult += 0.25; break;
      case "coins2": fx.coinMult += 0.6; break;
      case "coins3": fx.coinMult += 1; break;
      case "skip": fx.freeSkips += 1; break;
      case "revive": fx.revive += 1; break;
      case "steal": fx.stealPct += 50; break;
      case "steal2": fx.stealPct += 150; break;
      case "group": fx.groupMult += 0.4; break;
      case "god": fx.hearts += 2; fx.coinMult += 1; fx.freezeSecs += 6; break;
      default: break;
    }
  }
  fx.coinMult = Math.min(3, fx.coinMult); // MAX_COIN_MULT cap (economy.js)
  return fx;
}
