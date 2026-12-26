import { readStore, writeStore, newId } from "@/lib/storage";

export function defaultProfile(nickname, refBy = "") {
  return {
    nickname,
    user_id: "",
    email: "",
    registered: false,
    marketing_opt_in: false,
    shop_discount_until: "",
    coins: 100,
    unlocked_map: 1,
    current_map: 1,
    map_progress: {},
    wheel_last_at: "",
    invites_count: 0,
    invite_claimed: [],
    ad_coins_date: "",
    ad_coins_today: 0,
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
    trophies: 0,
    tourney_claimed: [],
    trophy_road_claimed: [],
    ref_by: refBy,
    mascot_on: true,
    animations_on: true,
  };
}

function profiles() { return readStore("profiles", {}); }
export async function findProfile(nickname) { return profiles()[nickname] || null; }
export async function createProfile(nickname, refBy) {
  const all = profiles();
  if (!all[nickname]) { all[nickname] = { ...defaultProfile(nickname, refBy), id: newId() }; writeStore("profiles", all); }
  return all[nickname];
}
export async function updateProfile(id, patch) {
  const all = profiles();
  const key = Object.keys(all).find((k) => all[k].id === id);
  if (!key) return null;
  all[key] = { ...all[key], ...patch };
  writeStore("profiles", all);
  return all[key];
}
export async function deleteProfileRecord(id) {
  const all = profiles();
  const key = Object.keys(all).find((k) => all[k].id === id);
  if (key) { delete all[key]; writeStore("profiles", all); }
  return true;
}
export async function submitTournament(nickname, weekKey, score, level) {
  score = Math.max(0, Math.min(20000, Math.round(score) || 0)); level = Math.max(0, Math.min(10, level | 0));
  const rows = readStore("tournament", []);
  const i = rows.findIndex((r) => r.nickname === nickname && r.week_key === weekKey);
  if (i < 0) rows.push({ id: newId(), nickname, week_key: weekKey, score, level, run_date: new Date().toISOString().slice(0, 10) });
  else { rows[i].score = Math.max(score, rows[i].score || 0); rows[i].level = Math.max(level, rows[i].level || 0); }
  writeStore("tournament", rows);
  return rows[i < 0 ? rows.length - 1 : i];
}
export async function fetchTournament(weekKey) {
  return readStore("tournament", []).filter((r) => r.week_key === weekKey).sort((a, b) => b.score - a.score).slice(0, 100);
}
export async function fetchHallOfFame() { return readStore("hall_of_fame", []); }

export async function restoreProfileSnapshot(snapshot){
  if(!snapshot?.nickname) return null;
  const all=profiles(); all[snapshot.nickname]={...defaultProfile(snapshot.nickname),...snapshot,id:snapshot.id||newId()};
  writeStore("profiles",all); return all[snapshot.nickname];
}
