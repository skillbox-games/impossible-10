import { readStore, writeStore, newId } from "./storage.js";
import { normalizeNick } from "./gameLogic.js";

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
    ref_bonus_claimed: false,
    referral_claimed: false,
    cards: {},
    equipped_cards: [],
    daily_quests: null,
    daily_run_date: "",
    daily_runs_total: 0,
    daily_best_date: "",
    daily_best_score: 0,
    daily_best_level: 0,
    daily_best_won: false,
    best_streak_days: 0,
    xp: 0,
    pass_claimed: [],
    team_box_claimed: [],
    group_code: "",
    mascot_on: true,
    animations_on: true,
    sound_on: true,
  };
}


const ARRAY_FIELDS = ["owned_skins","owned_frames","owned_effects","achievements","missions_claimed","invite_claimed","tourney_claimed","trophy_road_claimed","equipped_cards","team_box_claimed","pass_claimed"];
const OBJECT_FIELDS = ["map_progress","cards"];
const NUMBER_FIELDS = ["coins","gems","unlocked_map","current_map","invites_count","ad_coins_today","max_hearts","streak_freezes","rewarded_hearts_today","skip_tokens","extra_lives","plus5s","shields","hints","daily_streak","best_level","best_score","levels_passed_total","games_played","bots_beaten","bosses_beaten","gems_earned_total","trophies","daily_runs_total","daily_best_score","daily_best_level","best_streak_days","xp"];
const STRING_FIELDS = ["user_id","email","shop_discount_until","wheel_last_at","wheel_ad_date","ad_coins_date","rewarded_hearts_date","equipped_skin","equipped_frame","equipped_effect","last_daily_claim","awarded_week","ref_by","group_code","daily_run_date","daily_best_date"];
/** Migrate any old/corrupt profile shape to the current one. Never throws. */
export function normalizeProfile(raw, nicknameHint = "") {
  const src = raw && typeof raw === "object" && !Array.isArray(raw) ? raw : {};
  const nickname = normalizeNick(typeof src.nickname === "string" && src.nickname ? src.nickname : nicknameHint);
  const out = { ...defaultProfile(nickname || "Player"), ...src, nickname: nickname || "Player" };
  for (const f of ARRAY_FIELDS) out[f] = Array.isArray(src[f]) ? src[f].filter((x) => typeof x === "string" || typeof x === "number") : [...(defaultProfile("x")[f] || [])];
  for (const f of OBJECT_FIELDS) {
    if (Array.isArray(src[f])) { // old shape: list of ids -> count map
      out[f] = {}; for (const id of src[f]) if (typeof id === "string") out[f][id] = (out[f][id] || 0) + 1;
    } else out[f] = src[f] && typeof src[f] === "object" ? { ...src[f] } : {};
  }
  for (const f of NUMBER_FIELDS) { const n = Number(src[f]); out[f] = Number.isFinite(n) ? n : (defaultProfile("x")[f] ?? 0); }
  for (const f of STRING_FIELDS) out[f] = typeof src[f] === "string" ? src[f] : "";
  out.registered = Boolean(src.registered); out.marketing_opt_in = Boolean(src.marketing_opt_in);
  out.daily_best_won = Boolean(src.daily_best_won);
  out.ref_bonus_claimed = Boolean(src.ref_bonus_claimed); out.referral_claimed = Boolean(src.referral_claimed);
  out.mascot_on = src.mascot_on !== false; out.animations_on = src.animations_on !== false;
  out.sound_on = src.sound_on !== false;
  // Dedupe equipped cards: the same card listed twice would double-count
  // its effect in cardEffects.
  out.equipped_cards = [...new Set(out.equipped_cards.filter((x) => typeof x === "string"))].slice(0, 3);
  for (const f of ["owned_skins", "owned_frames", "owned_effects", "achievements", "missions_claimed"]) {
    out[f] = [...new Set(out[f].filter((x) => typeof x === "string"))];
  }
  // Clamp numeric fields to sane ranges (corrupt/edited saves).
  for (const f of NUMBER_FIELDS) out[f] = Math.max(0, out[f]);
  out.unlocked_map = Math.min(10, Math.max(1, Math.floor(out.unlocked_map) || 1));
  out.current_map = Math.min(out.unlocked_map, Math.max(1, Math.floor(out.current_map) || 1));
  out.max_hearts = Math.min(5, Math.max(3, Math.floor(out.max_hearts) || 3));
  out.best_level = Math.min(10, Math.floor(out.best_level));
  out.daily_best_level = Math.min(10, Math.floor(out.daily_best_level));
  out.best_score = Math.min(20000, Math.floor(out.best_score));
  out.daily_best_score = Math.min(20000, Math.floor(out.daily_best_score));
  out.invites_count = Math.min(10, Math.floor(out.invites_count));
  for (const [k, v] of Object.entries(out.cards)) {
    const n = Math.floor(Number(v));
    if (!Number.isFinite(n) || n < 1) delete out.cards[k];
    else out.cards[k] = Math.min(5, n);
  }
  out.equipped_cards = out.equipped_cards.filter((id) => out.cards[id]);
  for (const [k, v] of Object.entries(out.map_progress)) {
    const n = Math.floor(Number(v));
    out.map_progress[k] = Number.isFinite(n) ? Math.min(10, Math.max(0, n)) : 0;
  }
  const dq = src.daily_quests;
  out.daily_quests = dq && typeof dq === "object" && !Array.isArray(dq)
    ? { date: typeof dq.date === "string" ? dq.date : "", runs: Number(dq.runs) || 0, levels: Number(dq.levels) || 0, bestScore: Number(dq.bestScore) || 0, bestLevel: Number(dq.bestLevel) || 0, claimed: Array.isArray(dq.claimed) ? dq.claimed : [] }
    : null;
  if (!out.id || typeof out.id !== "string") out.id = newId();
  return out;
}

function profiles() { const raw = readStore("profiles", {}); return raw && typeof raw === "object" && !Array.isArray(raw) ? raw : {}; }

function profileKey(all, nickname) {
  if (all[nickname]) return nickname;
  const lower = (nickname || "").toLowerCase();
  return Object.keys(all).find((k) => k.toLowerCase() === lower) || null;
}
export async function findProfile(nickname) {
  const all = profiles(); const key = profileKey(all, nickname);
  if (!key) return null;
  const p = normalizeProfile(all[key], key); all[key] = p; writeStore("profiles", all); return p;
}
export async function createProfile(nickname, refBy) {
  const all = profiles(); const key = profileKey(all, nickname);
  if (key) return normalizeProfile(all[key], key);
  all[nickname] = { ...defaultProfile(nickname, refBy), id: newId() }; writeStore("profiles", all);
  return all[nickname];
}
export async function updateProfile(id, patch) {
  const all = profiles();
  const key = Object.keys(all).find((k) => all[k].id === id);
  if (!key) return null;
  // Nickname is bound to the account: a patch can never rename a profile
  // into someone else (or rebind it to another auth user).
  const safe = { ...patch };
  if (safe.nickname && safe.nickname.toLowerCase() !== key.toLowerCase()) delete safe.nickname;
  if (all[key].user_id && safe.user_id && safe.user_id !== all[key].user_id) delete safe.user_id;
  all[key] = normalizeProfile({ ...all[key], ...safe, nickname: key }, key);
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
  const all=profiles(); all[snapshot.nickname]=normalizeProfile(snapshot, snapshot.nickname);
  writeStore("profiles",all); return all[snapshot.nickname];
}
