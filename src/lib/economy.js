// Economy: prices, rewards, missions, achievements, shop catalogue.

// v46 pricing (owner 27.12: "skip costs 540?! A skip should cost at
// least 10,000 — make logical prices"). Coins are hard to earn
// (~150-300 per good run), so power-ups are serious sinks now:
// hint 1,500 / freeze 3,000 / shield 4,500 / +5s 5,000 / life 9,000 /
// skip token 15,000, chest 5,000, in-run skip from 12,000 (so even
// after the 10% registration discount it stays above 10,000).
export const LEVEL_COINS = (level, map = 1) => 8 + level * 4 + (map - 1) * 4;
export const RUN_BONUS = (level, map = 1) => (level >= 10 ? 200 + map * 30 : level * 8);
export const SKIP_PRICE = (level, map = 1) => 12000 + (level - 1) * 1500 + (map - 1) * 1000;
export const MAX_SKIPS = 2;
export const CHEST_PRICE = 5000;
export const BOT_BONUS = 60;
export const BOT_BONUS_DAILY_CAP = 3;
export const BOSS_GEMS_FIRST = 4;
export const BOSS_GEMS_REPEAT = 1;
// Card/group coin multipliers stack additively but never past 3x total.
export const MAX_COIN_MULT = 3;

export const CHEST_ODDS = [
  { label: "Coins", chance: 60, color: "text-amber-300" },
  { label: "Power-up", chance: 25, color: "text-emerald-300" },
  { label: "Gems", chance: 8, color: "text-cyan-300" },
  { label: "Rare skin", chance: 5.5, color: "text-fuchsia-300" },
  { label: "Legendary skin", chance: 1.5, color: "text-amber-400" },
];

export const RARITY = {
  common: { label: "Common", border: "border-white/20", text: "text-white/70" },
  rare: { label: "Rare", border: "border-cyan-400/60", text: "text-cyan-300" },
  epic: { label: "Epic", border: "border-fuchsia-400/60", text: "text-fuchsia-300" },
  legendary: { label: "Legendary", border: "border-amber-400/70", text: "text-amber-300" },
};

export const DAILY_REWARDS = [
  { day: 1, coins: 30 },
  { day: 2, coins: 45 },
  { day: 3, coins: 60 },
  { day: 4, coins: 80, freeze: 1 },
  { day: 5, coins: 100 },
  { day: 6, coins: 130, freeze: 1 },
  { day: 7, coins: 180, gems: 1 },
];

export const MISSIONS = [
  { id: "play_3", title: "Warm up", desc: "Play 3 runs", metric: "games_played", target: 3, coins: 45 },
  { id: "reach_5", title: "Level 5 club", desc: "Reach Level 5 in one run", metric: "best_level", target: 5, coins: 60, gems: 1 },
  { id: "beat_bot", title: "Bot slayer", desc: "Beat a bot in Challenge-a-Bot", metric: "bots_beaten", target: 1, coins: 100 },
  { id: "pass_10", title: "Ten deep", desc: "Pass 10 levels in total", metric: "levels_passed_total", target: 10, coins: 66 },
  { id: "streak_3", title: "Regular", desc: "Claim 3 daily rewards in a row", metric: "daily_streak", target: 3, coins: 100, gems: 1 },
  { id: "beat_boss", title: "The 1%", desc: "Beat the Final Boss", metric: "bosses_beaten", target: 1, coins: 166, gems: 4 },
  { id: "trophy_30", title: "Cup hunter", desc: "Earn 30 trophies in tournaments", metric: "trophies", target: 30, coins: 150, gems: 2 },
  { id: "trophy_150", title: "Silver league", desc: "Reach 150 trophies", metric: "trophies", target: 150, coins: 400, gems: 5 },
  { id: "play_25", title: "Marathon", desc: "Play 25 runs", metric: "games_played", target: 25, coins: 250, gems: 3 },
];

export const ACHIEVEMENTS = [
  { id: "first_win", title: "First Run", desc: "Finish your first run", metric: "games_played", target: 1, coins: 30 },
  { id: "level5", title: "Level 5 Club", desc: "Reach Level 5", metric: "best_level", target: 5, coins: 66 },
  { id: "bot_slayer", title: "Beat a Bot", desc: "Outscore a bot rival", metric: "bots_beaten", target: 1, coins: 66 },
  { id: "rich", title: "Rich", desc: "Hold 1,000 coins", metric: "coins", target: 1000, gems: 1 },
  { id: "gem_hunter", title: "Gem Hunter", desc: "Earn 50 gems", metric: "gems_earned_total", target: 50 },
  { id: "impossible", title: "The 1%", desc: "Beat Level 10", metric: "bosses_beaten", target: 1, gems: 4 },
  { id: "streaker", title: "Streak Master", desc: "7-day login streak", metric: "daily_streak", target: 7, gems: 4 },
  { id: "collector", title: "Collector", desc: "Own 3 skins", metric: "skins", target: 3, coins: 100 },
  { id: "cup_winner", title: "Cup Hunter", desc: "Earn 30 trophies", metric: "trophies", target: 30, coins: 150 },
  { id: "diamond", title: "Diamond League", desc: "Reach 1,800 trophies", metric: "trophies", target: 1800, gems: 25 },
  { id: "daily_5", title: "Daily Devotee", desc: "Finish the Daily Challenge 5 times", metric: "daily_runs_total", target: 5, coins: 200, gems: 2 },
  { id: "streak_14", title: "Two-Week Flame", desc: "14-day login streak", metric: "daily_streak", target: 14, coins: 400, gems: 6 },
  { id: "runs_100", title: "Century Runner", desc: "Play 100 runs", metric: "games_played", target: 100, coins: 500, gems: 5 },
  { id: "card_collector", title: "Card Collector", desc: "Own 10 different battle cards", metric: "cards_owned", target: 10, coins: 300, gems: 3 },
  { id: "map_5", title: "Halfway to Hell", desc: "Unlock Map 5", metric: "unlocked_map", target: 5, coins: 350, gems: 4 },
];

// Streak milestone bonuses, paid once when the streak first reaches them.
export const STREAK_MILESTONES = [
  { at: 3, coins: 100 },
  { at: 7, coins: 250, gems: 2 },
  { at: 14, coins: 500, gems: 5 },
  { at: 30, coins: 1500, gems: 15 },
  { at: 60, coins: 4000, gems: 40 },
  { at: 100, coins: 10000, gems: 100 },
];
export function streakMilestone(streak) {
  return STREAK_MILESTONES.find((m) => m.at === streak) || null;
}
export function nextStreakMilestone(streak) {
  return STREAK_MILESTONES.find((m) => m.at > streak) || null;
}

// Comeback bonus: a returning player whose streak died (missed days,
// not enough freezes) gets a welcome-back payout instead of a bare
// reset to Day 1. Scales with days away + the streak they lost, capped
// well below what claiming daily would have paid — waiting never profits.
// Single source of truth: DailyRewardCard promises exactly this number
// and claimDaily pays exactly this number.
export function comebackBonus(gap, prevStreak) {
  if (!Number.isFinite(gap) || gap <= 1 || !(prevStreak > 0)) return 0;
  const missed = gap - 1;
  return Math.min(240, 60 + missed * 20 + Math.min(prevStreak, 14) * 5);
}

export const POWER_UPS = [
  { id: "skip_token", kind: "powerup", field: "skip_tokens", name: "Skip Level Token", desc: "Skips one level. Never works on Level 10.", price: 15000, currency: "coins", icon: "⏭", rarity: "rare" },
  { id: "extra_life", kind: "powerup", field: "extra_lives", name: "Extra Life", desc: "Revive once when your lives run out.", price: 9000, currency: "coins", icon: "❤️", rarity: "rare" },
  { id: "plus5s", kind: "powerup", field: "plus5s", name: "+5 Seconds", desc: "Adds 5 seconds to any timed level.", price: 5000, currency: "coins", icon: "⏱", rarity: "common" },
  { id: "shield", kind: "powerup", field: "shields", name: "Shield", desc: "Absorbs one failed level automatically.", price: 4500, currency: "coins", icon: "🛡", rarity: "rare" },
  { id: "hint", kind: "powerup", field: "hints", name: "Hint", desc: "Clue on memory, shape and backwards levels.", price: 1500, currency: "coins", icon: "💡", rarity: "common" },
  { id: "streak_freeze", kind: "powerup", field: "streak_freezes", name: "Streak Freeze", desc: "Protects your daily streak for one missed day.", price: 3000, currency: "coins", icon: "🧊", rarity: "rare" },
];

export const SKINS = [
  { id: "neon", kind: "skin", name: "Neon Default", desc: "The classic look.", price: 0, currency: "coins", rarity: "common", starter: true },
  { id: "synthwave", kind: "skin", name: "Synthwave Sunset", desc: "Pink haze, 1984 energy.", price: 15000, currency: "coins", rarity: "rare" },
  { id: "toxic", kind: "skin", name: "Toxic Sludge", desc: "Radioactive and rude.", price: 25000, currency: "coins", rarity: "rare" },
  { id: "ice", kind: "skin", name: "Cryo Freeze", desc: "Cold blooded.", price: 120, currency: "gems", rarity: "epic" },
  { id: "gold", kind: "skin", name: "Molten Gold", desc: "Chest-exclusive legendary theme.", price: null, currency: "coins", rarity: "legendary", chestOnly: true },
  { id: "champion", kind: "skin", name: "Champion Aura", desc: "Tournament-only. Win a week to earn it.", price: null, currency: "gems", rarity: "legendary", tournamentOnly: true },
  { id: "party", kind: "skin", name: "Saturday Party", desc: "Saturday event only. Beat Level 10 during the event.", price: null, currency: "gems", rarity: "legendary", eventOnly: true },
];

export const FRAMES = [
  { id: "frame_none", kind: "frame", name: "No Frame", desc: "Just your face.", price: 0, currency: "coins", rarity: "common", starter: true },
  { id: "frame_neon", kind: "frame", name: "Neon Ring", desc: "Glowing outline.", price: 8000, currency: "coins", rarity: "rare" },
  { id: "frame_gold", kind: "frame", name: "Gold Halo", desc: "For the wealthy.", price: 100, currency: "gems", rarity: "epic" },
  { id: "frame_champion", kind: "frame", name: "Champion Crown", desc: "Tournament-only. Top 1 of the week.", price: null, currency: "gems", rarity: "legendary", tournamentOnly: true },
  { id: "frame_crown", kind: "frame", name: "Crown of the 1%", desc: "Earned by beating Level 10. Cannot be bought.", price: null, currency: "gems", rarity: "legendary", bossOnly: true },
  { id: "frame_party", kind: "frame", name: "Party Frame", desc: "Saturday event only. Beat Level 10 during the event.", price: null, currency: "gems", rarity: "legendary", eventOnly: true },
];

export const MAX_HEART_UPGRADES = [
  {
    id: "max_hearts_4",
    kind: "upgrade",
    name: "Max Hearts 4",
    desc: "Start every run with 4 hearts instead of 3.",
    price: 40,
    currency: "gems",
    rarity: "epic",
    from: 3,
    to: 4,
    icon: "❤️",
  },
  {
    id: "max_hearts_5",
    kind: "upgrade",
    name: "Max Hearts 5",
    desc: "The ceiling: 5 hearts per run. Needs Max Hearts 4 first.",
    price: 150,
    currency: "gems",
    rarity: "legendary",
    from: 4,
    to: 5,
    icon: "💖",
  },
];

export const EFFECTS = [
  { id: "effect_none", kind: "effect", name: "Standard Confetti", desc: "The default explosion.", price: 0, currency: "coins", rarity: "common", starter: true },
  { id: "effect_void", kind: "effect", name: "Void Storm", desc: "Purple chaos on a win.", price: 20000, currency: "coins", rarity: "rare" },
  { id: "effect_plasma", kind: "effect", name: "Plasma Burst", desc: "Electric cyan sparks.", price: 90, currency: "gems", rarity: "epic" },
  { id: "effect_gold", kind: "effect", name: "Gold Rain", desc: "Legendary victory shower.", price: 180, currency: "gems", rarity: "legendary" },
];

export const PREMIUM_PACKS = [
  { id: "starter", name: "Starter Pack", price: "$0.99", coins: 500, gems: 5, perks: ["500 coins", "5 gems"], accent: "from-emerald-400/20 to-cyan-400/10" },
  { id: "pro", name: "Pro Pack", price: "$2.99", coins: 2000, gems: 25, perks: ["2,000 coins", "25 gems", "2 skip tokens"], accent: "from-fuchsia-500/20 to-purple-500/10" },
  { id: "whale", name: "Whale Pack", price: "$4.99", coins: 6000, gems: 80, perks: ["6,000 coins", "80 gems", "VIP frame"], accent: "from-amber-400/20 to-rose-500/10" },
  { id: "vip", name: "VIP Pass", price: "$9.99", coins: 0, gems: 0, perks: ["Monthly gems", "Exclusive frame", "Priority tournaments"], accent: "from-cyan-400/20 to-emerald-400/10" },
];

export const SHOP_INDEX = Object.fromEntries(
  [...POWER_UPS, ...SKINS, ...FRAMES, ...EFFECTS].map((item) => [item.id, item]),
);

export function isOwned(profile, item) {
  if (!profile || !item) return false;
  if (item.kind === "skin") return (profile.owned_skins || []).includes(item.id);
  if (item.kind === "frame") return (profile.owned_frames || []).includes(item.id);
  if (item.kind === "effect") return (profile.owned_effects || []).includes(item.id);
  return false;
}

export function frameClass(id) {
  if (id === "frame_neon") return "ring-2 ring-emerald-400 shadow-[0_0_16px_-2px_rgba(0,255,190,0.9)]";
  if (id === "frame_gold") return "ring-2 ring-amber-300 shadow-[0_0_16px_-2px_rgba(255,210,59,0.9)]";
  if (id === "frame_champion") return "ring-2 ring-fuchsia-400 shadow-[0_0_18px_-2px_rgba(232,64,255,0.9)]";
  if (id === "frame_crown") return "ring-2 ring-amber-300 shadow-[0_0_22px_-2px_rgba(255,210,59,1)]";
  if (id === "frame_party") return "ring-2 ring-fuchsia-300 shadow-[0_0_22px_-2px_rgba(232,64,255,1)]";
  return "ring-1 ring-white/20";
}

export function effectColors(id) {
  if (id === "effect_plasma") return ["#22d3ee", "#a855f7", "#ffffff"];
  if (id === "effect_void") return ["#7c3aed", "#1e1b4b", "#c4b5fd"];
  if (id === "effect_gold") return ["#ffd23b", "#ffb020", "#fff7d6"];
  return ["#00e58a", "#e840ff", "#3b82ff", "#ffd23b", "#ffffff"];
}

export function metricValue(profile, metric) {
  if (!profile) return 0;
  if (metric === "skins") return (profile.owned_skins || []).length;
  if (metric === "cards_owned") return Object.keys(profile.cards || {}).length;
  return profile[metric] || 0;
}

export function missionProgress(profile, mission) {
  return Math.min(mission.target, metricValue(profile, mission.metric));
}

export function syncAchievements(profile) {
  if (!profile) return null;
  // Loop until stable: a reward can itself cross the next threshold
  // (e.g. badge coins pushing the balance over the "Rich" 1,000 line),
  // and that badge must unlock in the same sync, not on the next run.
  const unlocked = [];
  let coins = 0;
  let gems = 0;
  const owned = new Set(profile.achievements || []);
  for (let pass = 0; pass < ACHIEVEMENTS.length; pass++) {
    const view = {
      ...profile,
      coins: (profile.coins || 0) + coins,
      gems: (profile.gems || 0) + gems,
      gems_earned_total: (profile.gems_earned_total || 0) + gems,
    };
    let grew = false;
    for (const a of ACHIEVEMENTS) {
      if (owned.has(a.id)) continue;
      if (metricValue(view, a.metric) >= a.target) {
        owned.add(a.id);
        unlocked.push(a);
        coins += a.coins || 0;
        gems += a.gems || 0;
        grew = true;
      }
    }
    if (!grew) break;
  }
  if (!unlocked.length) return null;
  return {
    unlocked,
    patch: {
      achievements: [...(profile.achievements || []), ...unlocked.map((a) => a.id)],
      coins: (profile.coins || 0) + coins,
      gems: (profile.gems || 0) + gems,
      gems_earned_total: (profile.gems_earned_total || 0) + gems,
    },
  };
}

export function rollChest(random = Math.random) {
  const r = random();
  if (r < 0.6) return { type: "coins", amount: 2500 + Math.floor(random() * 2500) };
  if (r < 0.85) {
    const item = POWER_UPS[Math.floor(random() * POWER_UPS.length)];
    return { type: "powerup", id: item.id, name: item.name, icon: item.icon };
  }
  if (r < 0.93) return { type: "gems", amount: 4 + Math.floor(random() * 5) };
  if (r < 0.985) {
    const rare = ["synthwave", "toxic", "frame_neon"][Math.floor(random() * 3)];
    return { type: "cosmetic", id: rare, name: SHOP_INDEX[rare].name, icon: "🎨" };
  }
  return { type: "cosmetic", id: "gold", name: "Molten Gold", icon: "🏆" };
}
/** Weekend Frenzy: Sat+Sun (local) run coins are doubled. */
export function activeEvent(now = new Date()) {
  const day = now.getDay();
  if (day === 0 || day === 6) return { id: "weekend", name: "WEEKEND FRENZY", emoji: "🎉", coinMult: 2,
    desc: "Double run coins all weekend!" };
  return null;
}

const QUEST_POOL = [
  { id: "runs3", title: "Play 3 runs today", metric: "runs", target: 3, coins: 90 },
  { id: "levels8", title: "Pass 8 levels today", metric: "levels", target: 8, coins: 120 },
  { id: "score1500", title: "Score 1,500 in one run", metric: "bestScore", target: 1500, coins: 150, gems: 1 },
  { id: "level6", title: "Reach Level 6 today", metric: "bestLevel", target: 6, coins: 130 },
  { id: "runs5", title: "Play 5 runs today", metric: "runs", target: 5, coins: 160, gems: 1 },
  { id: "levels15", title: "Pass 15 levels today", metric: "levels", target: 15, coins: 220, gems: 2 },
];
export function dailyQuests(dateKey) {
  let h = 0; for (const c of dateKey) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  const pool = [...QUEST_POOL];
  const out = [];
  for (let i = 0; i < 3; i++) out.push(pool.splice(h % pool.length, 1)[0]), h = (h * 1103515245 + 12345) >>> 0;
  return out;
}

// Mini season pass (free track): XP from runs, 20 tiers, claim once each.
// Premium track intentionally absent until real payments exist.
export const PASS_TIERS = Array.from({ length: 30 }, (_, i) => {
  const tier = i + 1;
  return {
    tier,
    xp: tier * 100,
    coins: tier === 30 ? 1500 : tier === 20 ? 500 : 50 + tier * 10,
    gems: tier === 30 ? 30 : tier === 20 ? 10 : tier % 5 === 0 ? 2 : 0,
    item: tier === 10 ? "shields" : tier === 15 ? "skip_tokens" : null,
  };
});
export function passTierForXp(xp = 0) {
  return PASS_TIERS.filter((t) => xp >= t.xp).length;
}
export function nextPassTier(xp = 0) {
  return PASS_TIERS.find((t) => xp < t.xp) || null;
}

// End-of-run claim strip (v40): diff claimable daily quest / mission /
// pass tier before vs after a run, so the EndScreen can offer the claim
// (or the single nearest incomplete goal) at peak intent instead of
// burying it in the collapsed home rewards section. Pure + testable;
// claiming still goes through the canonical claim fns in ProfileContext.
function claimableGoals(profile, dateKey) {
  if (!profile) return [];
  const out = [];
  const dq = profile.daily_quests?.date === dateKey ? profile.daily_quests : null;
  for (const q of dailyQuests(dateKey)) {
    const progress = dq?.[q.metric] || 0;
    if (progress >= q.target && !(dq?.claimed || []).includes(q.id)) {
      out.push({ kind: "quest", id: q.id, coins: q.coins || 0, gems: q.gems || 0, progress, target: q.target, metric: q.metric });
    }
  }
  for (const m of MISSIONS) {
    const progress = metricValue(profile, m.metric);
    if (progress >= m.target && !(profile.missions_claimed || []).includes(m.id)) {
      out.push({ kind: "mission", id: m.id, coins: m.coins || 0, gems: m.gems || 0, progress, target: m.target, metric: m.metric });
    }
  }
  for (const tier of PASS_TIERS) {
    if ((profile.xp || 0) >= tier.xp && !(profile.pass_claimed || []).includes(tier.tier)) {
      out.push({ kind: "pass", id: tier.tier, coins: tier.coins || 0, gems: tier.gems || 0, progress: profile.xp || 0, target: tier.xp, metric: "xp" });
    }
  }
  return out;
}

function nearestGoal(profile, dateKey) {
  if (!profile) return null;
  const candidates = [];
  const dq = profile.daily_quests?.date === dateKey ? profile.daily_quests : null;
  for (const q of dailyQuests(dateKey)) {
    const progress = dq?.[q.metric] || 0;
    if (progress < q.target && !(dq?.claimed || []).includes(q.id)) {
      candidates.push({ kind: "quest", id: q.id, coins: q.coins || 0, gems: q.gems || 0, progress, target: q.target, metric: q.metric });
    }
  }
  for (const m of MISSIONS) {
    const progress = metricValue(profile, m.metric);
    if (progress < m.target && !(profile.missions_claimed || []).includes(m.id)) {
      candidates.push({ kind: "mission", id: m.id, coins: m.coins || 0, gems: m.gems || 0, progress, target: m.target, metric: m.metric });
    }
  }
  const next = nextPassTier(profile.xp || 0);
  if (next && !(profile.pass_claimed || []).includes(next.tier)) {
    candidates.push({ kind: "pass", id: next.tier, coins: next.coins || 0, gems: next.gems || 0, progress: profile.xp || 0, target: next.xp, metric: "xp" });
  }
  if (!candidates.length) return null;
  // Closest by completion ratio; ties go to the bigger coin payout.
  candidates.sort((a, b) => (b.progress / b.target - a.progress / a.target) || (b.coins - a.coins));
  return { ...candidates[0], claimable: false };
}

/** { claimable:true, kind, id, coins, gems, progress, target, metric }
 *  for a newly-claimable (else any claimable) goal, else the nearest
 *  incomplete goal with claimable:false, else null. */
export function retentionStrip(before, after, dateKey) {
  if (!after) return null;
  const beforeKeys = new Set(claimableGoals(before, dateKey).map((g) => `${g.kind}:${g.id}`));
  const claimable = claimableGoals(after, dateKey);
  const fresh = claimable.find((g) => !beforeKeys.has(`${g.kind}:${g.id}`));
  const pick = fresh || claimable[0];
  if (pick) return { ...pick, claimable: true };
  return nearestGoal(after, dateKey);
}
