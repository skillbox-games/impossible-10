import { base44 } from "@/api/base44Client";

export function defaultProfile(nickname, refBy = "") {
  return {
    nickname,
    user_id: "",
    email: "",
    registered: false,
    marketing_opt_in: false,
    shop_discount_until: "",
    coins: 100,
    gems: 0,
    max_hearts: 3,
    streak_freezes: 0,
    rewarded_hearts_today: 0,
    rewarded_hearts_date: "",
    skip_tokens: 0,
    extra_lives: 0,
    plus5s: 0,
    shields: 0,
    hints: 0,
    owned_skins: ["neon"],
    owned_frames: ["frame_none"],
    owned_effects: ["effect_none"],
    equipped_skin: "neon",
    equipped_frame: "frame_none",
    equipped_effect: "effect_none",
    achievements: [],
    missions_claimed: [],
    daily_streak: 0,
    last_daily_claim: "",
    best_level: 0,
    best_score: 0,
    levels_passed_total: 0,
    games_played: 0,
    bots_beaten: 0,
    bosses_beaten: 0,
    gems_earned_total: 0,
    awarded_week: "",
    ref_by: refBy,
    mascot_on: true,
    animations_on: true,
  };
}

export async function findProfile(nickname) {
  const page = await base44.entities.PlayerProfile.filter({ nickname }, { limit: 1 });
  return page.items?.[0] || null;
}

export async function createProfile(nickname, refBy) {
  return base44.entities.PlayerProfile.create(defaultProfile(nickname, refBy));
}

export async function updateProfile(id, patch) {
  return base44.entities.PlayerProfile.update(id, patch);
}

export async function deleteProfileRecord(id) {
  return base44.entities.PlayerProfile.delete(id);
}

export async function submitTournament(nickname, weekKey, score, level) {
  const page = await base44.entities.TournamentScore.filter(
    { nickname, week_key: weekKey },
    { limit: 1 },
  );
  const existing = page.items?.[0];
  if (!existing) {
    return base44.entities.TournamentScore.create({
      nickname,
      week_key: weekKey,
      score,
      level,
      run_date: new Date().toISOString().slice(0, 10),
    });
  }
  if (score > (existing.score || 0) || level > (existing.level || 0)) {
    return base44.entities.TournamentScore.update(existing.id, {
      score: Math.max(score, existing.score || 0),
      level: Math.max(level, existing.level || 0),
    });
  }
  return existing;
}

export async function fetchTournament(weekKey) {
  const page = await base44.entities.TournamentScore.filter(
    { week_key: weekKey },
    { sort: "-score", limit: 100 },
  );
  return page.items || [];
}

export async function fetchHallOfFame() {
  const page = await base44.entities.HallOfFame.list({ sort: "-week_key", limit: 8 });
  return page.items || [];
}