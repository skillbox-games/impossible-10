import { readStore, writeStore, newId } from "./storage.js";
import { normalizeNick } from "./gameLogic.js";
import { ACHIEVEMENTS, MISSIONS, SKINS, FRAMES, EFFECTS } from "./economy.js";
import { CARDS, MAX_CARD_COPIES } from "./cards.js";

export function defaultProfile(nickname, refBy = "") {
  return {
    nickname,
    nickname_changes: 0,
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
    wheel_ad_date: "",
    invites_count: 0,
    invite_claimed: [],
    ad_coins_date: "",
    ad_coins_today: 0,
    gems: 0,
    max_hearts: 3,
    streak_freezes: 0,
    rewarded_hearts_today: 0,
    rewarded_hearts_date: "",
    bot_bonus_today: 0,
    bot_bonus_date: "",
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
    social_gift_claimed: false,
    mystery_gift_claimed: false,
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
    event_claimed: [],
    event_gift_count: 0,
    group_code: "",
    gift_notice: "",
    mascot_on: true,
    animations_on: true,
    sound_on: true,
    large_text: false,
  };
}


const ARRAY_FIELDS = ["owned_skins","owned_frames","owned_effects","achievements","missions_claimed","invite_claimed","tourney_claimed","trophy_road_claimed","equipped_cards","team_box_claimed","pass_claimed","event_claimed"];
const OBJECT_FIELDS = ["map_progress","cards"];
const NUMBER_FIELDS = ["nickname_changes","coins","gems","unlocked_map","current_map","invites_count","ad_coins_today","max_hearts","streak_freezes","rewarded_hearts_today","bot_bonus_today","skip_tokens","extra_lives","plus5s","shields","hints","daily_streak","best_level","best_score","levels_passed_total","games_played","bots_beaten","bosses_beaten","gems_earned_total","trophies","daily_runs_total","daily_best_score","daily_best_level","best_streak_days","xp","event_gift_count"];
const STRING_FIELDS = ["user_id","email","shop_discount_until","wheel_last_at","wheel_ad_date","ad_coins_date","rewarded_hearts_date","bot_bonus_date","equipped_skin","equipped_frame","equipped_effect","last_daily_claim","awarded_week","ref_by","group_code","daily_run_date","daily_best_date","gift_notice"];
// Sane ceilings: a corrupt/edited save (or a hostile cloud row) must not
// mint fractional/huge balances or break rendering with Infinity.
const NUMBER_CAPS = { nickname_changes: 100000, coins: 100000000, gems: 1000000, trophies: 1000000, xp: 10000000,
  streak_freezes: 9999, skip_tokens: 9999, extra_lives: 9999, plus5s: 9999, shields: 9999, hints: 9999,
  daily_streak: 3650, best_streak_days: 3650, ad_coins_today: 100000, rewarded_hearts_today: 100, bot_bonus_today: 3 };
const STRING_CAPS = { user_id: 64, email: 254, group_code: 32, gift_notice: 120 };
const KNOWN = {
  owned_skins: new Set(SKINS.map((x) => x.id)),
  owned_frames: new Set(FRAMES.map((x) => x.id)),
  owned_effects: new Set(EFFECTS.map((x) => x.id)),
  achievements: new Set(ACHIEVEMENTS.map((x) => x.id)),
  missions_claimed: new Set(MISSIONS.map((x) => x.id)),
  cards: new Set(CARDS.map((x) => x.id)),
};
const clampNum = (v, cap) => {
  const n = Math.floor(Number(v));
  return Number.isFinite(n) ? Math.min(cap, Math.max(0, n)) : 0;
};
/** Migrate any old/corrupt profile shape to the current one. Never throws.
 *  Only known fields survive; unknown ids/fields are dropped so they
 *  cannot inflate metrics (achievements %, collector counts) forever. */
export function normalizeProfile(raw, nicknameHint = "") {
  const src = raw && typeof raw === "object" && !Array.isArray(raw) ? raw : {};
  const nickname = normalizeNick(typeof src.nickname === "string" && src.nickname ? src.nickname : nicknameHint) || "Player";
  const defaults = defaultProfile(nickname);
  const out = { ...defaults, nickname };
  for (const f of ARRAY_FIELDS) {
    out[f] = Array.isArray(src[f]) ? src[f].filter((x) => typeof x === "string" || typeof x === "number") : [...defaults[f]];
  }
  for (const f of OBJECT_FIELDS) {
    if (Array.isArray(src[f])) { // old shape: list of ids -> count map
      out[f] = {}; for (const id of src[f]) if (typeof id === "string") out[f][id] = (out[f][id] || 0) + 1;
    } else out[f] = src[f] && typeof src[f] === "object" ? { ...src[f] } : {};
  }
  for (const f of NUMBER_FIELDS) {
    // Missing field -> default; present-but-invalid -> 0 (never resurrect
    // the 100-coin starter balance from a corrupt "abc" value).
    out[f] = src[f] === undefined ? defaults[f] : clampNum(src[f], NUMBER_CAPS[f] ?? 1000000);
  }
  for (const f of STRING_FIELDS) {
    out[f] = typeof src[f] === "string" ? src[f].slice(0, STRING_CAPS[f] ?? 40) : "";
  }
  out.registered = Boolean(src.registered); out.marketing_opt_in = Boolean(src.marketing_opt_in);
  out.daily_best_won = Boolean(src.daily_best_won);
  out.ref_bonus_claimed = Boolean(src.ref_bonus_claimed); out.social_gift_claimed = Boolean(src.social_gift_claimed); out.mystery_gift_claimed = Boolean(src.mystery_gift_claimed); out.referral_claimed = Boolean(src.referral_claimed);
  out.mascot_on = src.mascot_on !== false; out.animations_on = src.animations_on !== false;
  out.sound_on = src.sound_on !== false;
  out.large_text = src.large_text === true;
  out.ref_by = normalizeNick(out.ref_by);
  // Only real group codes keep group benefits (Team Banner multiplier).
  if (!/^GRP-[ABCDEFGHJKMNPQRSTUVWXYZ23456789]{8}$/.test(out.group_code)) out.group_code = "";
  // Catalogue-known ids only; starters always owned; equipped must be owned.
  for (const f of ["owned_skins", "owned_frames", "owned_effects", "achievements", "missions_claimed"]) {
    out[f] = [...new Set(out[f].filter((x) => typeof x === "string" && KNOWN[f].has(x)))];
  }
  if (!out.owned_skins.includes("neon")) out.owned_skins.push("neon");
  if (!out.owned_frames.includes("frame_none")) out.owned_frames.push("frame_none");
  if (!out.owned_effects.includes("effect_none")) out.owned_effects.push("effect_none");
  if (!out.owned_skins.includes(out.equipped_skin)) out.equipped_skin = "neon";
  if (!out.owned_frames.includes(out.equipped_frame)) out.equipped_frame = "frame_none";
  if (!out.owned_effects.includes(out.equipped_effect)) out.equipped_effect = "effect_none";
  // Claim lists: dedupe + type/range filter (stale/duplicate claims must
  // not block or double-pay).
  out.invite_claimed = [...new Set(out.invite_claimed.filter((x) => Number.isInteger(x) && x >= 1 && x <= 10))];
  out.pass_claimed = [...new Set(out.pass_claimed.filter((x) => Number.isInteger(x) && x >= 1 && x <= 30))];
  out.trophy_road_claimed = [...new Set(out.trophy_road_claimed.filter((x) => Number.isInteger(x) && x >= 0 && x <= 100000))];
  out.tourney_claimed = [...new Set(out.tourney_claimed.filter((x) => typeof x === "string" && x.length <= 40))].slice(-100);
  out.team_box_claimed = [...new Set(out.team_box_claimed.filter((x) => typeof x === "string" && x.length <= 40))].slice(-100);
  out.event_claimed = [...new Set(out.event_claimed.filter((x) => typeof x === "string" && x.length <= 60))].slice(-20);
  out.event_gift_count = Math.min(1000, out.event_gift_count);
  out.unlocked_map = Math.min(10, Math.max(1, out.unlocked_map || 1));
  out.current_map = Math.min(out.unlocked_map, Math.max(1, out.current_map || 1));
  out.max_hearts = Math.min(5, Math.max(3, out.max_hearts || 3));
  out.best_level = Math.min(10, out.best_level);
  out.daily_best_level = Math.min(10, out.daily_best_level);
  out.best_score = Math.min(20000, out.best_score);
  out.daily_best_score = Math.min(20000, out.daily_best_score);
  out.invites_count = Math.min(10, out.invites_count);
  // cards[id] = copies owned (one run of use each), capped; a card at
  // zero copies leaves the inventory entirely.
  for (const [k, v] of Object.entries(out.cards)) {
    const n = clampNum(v, MAX_CARD_COPIES);
    if (!KNOWN.cards.has(k) || n < 1) delete out.cards[k];
    else out.cards[k] = n;
  }
  // Dedupe equipped cards (the same card listed twice would double-count
  // its effect) and unequip anything with no copies left.
  out.equipped_cards = [...new Set(out.equipped_cards.filter((x) => typeof x === "string" && out.cards[x]))].slice(0, 3);
  const mapProgress = {};
  for (const [k, v] of Object.entries(out.map_progress)) {
    const mapNo = Number(k);
    if (Number.isInteger(mapNo) && mapNo >= 1 && mapNo <= 10) mapProgress[mapNo] = Math.min(10, clampNum(v, 10));
  }
  out.map_progress = mapProgress;
  const dq = src.daily_quests;
  out.daily_quests = dq && typeof dq === "object" && !Array.isArray(dq)
    ? { date: typeof dq.date === "string" ? dq.date.slice(0, 20) : "",
        runs: clampNum(dq.runs, 100000), levels: clampNum(dq.levels, 100000),
        bestScore: Math.min(20000, clampNum(dq.bestScore, 20000)), bestLevel: Math.min(10, clampNum(dq.bestLevel, 10)),
        claimed: Array.isArray(dq.claimed) ? [...new Set(dq.claimed.filter((x) => typeof x === "string" && x.length <= 40))].slice(-20) : [] }
    : null;
  out.id = typeof src.id === "string" && src.id ? src.id.slice(0, 64) : newId();
  return out;
}

function profiles() {
  const raw = readStore("profiles", {});
  const all = Object.create(null);
  if (raw && typeof raw === "object" && !Array.isArray(raw)) {
    for (const [k, v] of Object.entries(raw)) if (v && typeof v === "object") all[k] = v;
  }
  return all;
}

function profileKey(all, nickname) {
  if (Object.prototype.hasOwnProperty.call(all, nickname)) return nickname;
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
  // into someone else (or rebind it to another auth user). The only
  // rename path is renameProfileRecord below, driven by the Settings
  // flow after validation, uniqueness and gem-cost checks.
  const safe = { ...patch };
  if (safe.nickname && safe.nickname.toLowerCase() !== key.toLowerCase()) delete safe.nickname;
  if (all[key].user_id && safe.user_id && safe.user_id !== all[key].user_id) delete safe.user_id;
  all[key] = normalizeProfile({ ...all[key], ...safe, nickname: key }, key);
  writeStore("profiles", all);
  return all[key];
}
/** Rename the local profile record: move it to the new nickname key
 *  (profiles are keyed by nickname), preserving id and all progress,
 *  and carry the local tournament rows over to the new name. Returns
 *  the renamed profile, or null when another local profile already
 *  owns the new name (case-insensitive) or the record is gone. The
 *  caller must already have validated the name, checked server
 *  uniqueness and deducted the gem cost in `nextProfile`. */
export async function renameProfileRecord(id, newNickname, nextProfile) {
  const all = profiles();
  const key = Object.keys(all).find((k) => all[k].id === id);
  if (!key) return null;
  const clash = profileKey(all, newNickname);
  if (clash && clash !== key) return null;
  const renamed = { ...normalizeProfile({ ...all[key], ...nextProfile, nickname: newNickname }, newNickname), id };
  if (clash !== newNickname) delete all[key];
  all[newNickname] = renamed;
  writeStore("profiles", all);
  // Local tournament rows are keyed by nickname: rename mine, merging
  // with any same-week row already under the new name (keep the best).
  const rows = readStore("tournament", []);
  if (rows.some((r) => r.nickname === key)) {
    const merged = [];
    for (const r of rows) {
      const row = r.nickname === key ? { ...r, nickname: newNickname } : r;
      const prev = merged.find((x) => x.nickname === row.nickname && x.week_key === row.week_key);
      if (prev) {
        prev.score = Math.max(prev.score || 0, row.score || 0);
        prev.level = Math.max(prev.level || 0, row.level || 0);
      } else merged.push({ ...row });
    }
    writeStore("tournament", merged);
  }
  return renamed;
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
