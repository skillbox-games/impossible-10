// Knockout tournaments vs real players (async) + 1v1 matchmaking queue.
// Real entries live in Supabase `tournament_entries` (see
// supabase-tournaments.sql). Until that SQL runs — or for guests — a local
// bracket with clearly labeled BOT opponents keeps the mode playable.
// Prizes are in-game coins/gems/trophies only. No real money, ever.
import { supabase } from "./supabase.js";
import { BOTS } from "./bots.js";
import { isoWeekKey } from "./week.js";
import { todayKey } from "./gameLogic.js";

export const LEAGUES = [
  { id: "bronze", name: "Bronze", emoji: "🥉", min: 0, color: "#d97706", grad: "linear-gradient(180deg,#fbbf24,#b45309)" },
  { id: "silver", name: "Silver", emoji: "🥈", min: 150, color: "#94a3b8", grad: "linear-gradient(180deg,#e2e8f0,#64748b)" },
  { id: "gold", name: "Gold", emoji: "🥇", min: 400, color: "#f59e0b", grad: "linear-gradient(180deg,#fde68a,#d97706)" },
  { id: "platinum", name: "Platinum", emoji: "💠", min: 900, color: "#22d3ee", grad: "linear-gradient(180deg,#a5f3fc,#0891b2)" },
  { id: "diamond", name: "Diamond", emoji: "💎", min: 1800, color: "#818cf8", grad: "linear-gradient(180deg,#c7d2fe,#6366f1)" },
];
export function leagueFor(trophies = 0) {
  let cur = LEAGUES[0];
  for (const l of LEAGUES) if (trophies >= l.min) cur = l;
  const next = LEAGUES[LEAGUES.indexOf(cur) + 1] || null;
  return { ...cur, next, progress: next ? Math.min(1, (trophies - cur.min) / (next.min - cur.min)) : 1 };
}

export const TROPHY_ROAD = [
  { at: 50, coins: 200, label: "200 🪙" },
  { at: 150, coins: 400, gems: 5, label: "400 🪙 + 5 💎" },
  { at: 400, coins: 800, gems: 10, label: "800 🪙 + 10 💎" },
  { at: 900, coins: 1500, gems: 20, label: "1,500 🪙 + 20 💎" },
  { at: 1800, coins: 3000, gems: 50, label: "3,000 🪙 + 50 💎" },
  { at: 3000, coins: 6000, gems: 100, label: "6,000 🪙 + 100 💎" },
];

export function tournamentDefs(now = new Date()) {
  return [
    {
      id: "daily", emoji: "⚡", name: "Daily Mini Cup", key: `daily-${todayKey(now)}`,
      entry: 100, tagline: "8 players · winner takes the cup · new every day",
      prizes: [
        { coins: 400, gems: 5, trophies: 30 }, { coins: 200, gems: 2, trophies: 15 },
        { coins: 100, gems: 1, trophies: 8 }, { coins: 100, gems: 1, trophies: 8 },
        { coins: 50, gems: 0, trophies: 3 },
      ],
    },
    {
      id: "weekly", emoji: "🏆", name: "Weekly Grand Cup", key: `weekly-${isoWeekKey(now)}`,
      entry: 250, tagline: "8 players · the big one · resets Monday",
      prizes: [
        { coins: 1000, gems: 25, trophies: 80 }, { coins: 500, gems: 10, trophies: 40 },
        { coins: 250, gems: 5, trophies: 20 }, { coins: 250, gems: 5, trophies: 20 },
        { coins: 100, gems: 0, trophies: 8 },
      ],
    },
  ];
}

// Score sanity cap: a perfect 10-level run cannot legitimately pass this.
// Anything above is clamped before it is stored or compared (anti-cheat).
export const MAX_SCORE = 20000;
export const clampScore = (s) => Math.max(0, Math.min(MAX_SCORE, Math.round(Number(s) || 0)));
export const clampStake = (s) => Math.max(0, Math.min(500, Math.floor(Number(s) || 0)));
const cleanNick = (n) => (typeof n === "string" ? n.slice(0, 32) : "");
const cleanScores = (scores) => {
  const out = {};
  if (scores && typeof scores === "object") {
    for (const r of ["qf", "sf", "f"]) if (scores[r] != null) out[r] = clampScore(scores[r]);
  }
  return out;
};

const LOCAL_KEY = "imp10_tournaments";
function loadLocal() {
  try { const v=JSON.parse(window.localStorage.getItem(LOCAL_KEY)); return v&&typeof v==="object"&&!Array.isArray(v)?v:{}; } catch { return {}; }
}
function saveLocal(patch) {
  const next = { ...loadLocal(), ...patch };
  try { window.localStorage.setItem(LOCAL_KEY, JSON.stringify(next)); } catch { /* ignore */ }
  return next;
}

export async function fetchEntries(key) {
  let cloud = null;
  try {
    const { data, error } = await supabase
      .from("tournament_entries").select("*").eq("tournament_key", key)
      .order("joined_at", { ascending: true }).limit(64);
    if (!error && Array.isArray(data)) cloud = data;
  } catch { /* table not created yet */ }
  const local = loadLocal()[key]?.entries || [];
  const byNick = new Map();
  for (const e of [...local, ...(cloud || [])]) {
    const nickname = cleanNick(e?.nickname);
    if (!nickname) continue;
    const prev = byNick.get(nickname);
    byNick.set(nickname, {
      nickname,
      scores: { ...(prev?.scores || {}), ...cleanScores(e.scores) },
      joined_at: prev?.joined_at || (typeof e.joined_at === "string" ? e.joined_at : new Date().toISOString()),
    });
  }
  return { entries: [...byNick.values()].sort((a, b) => String(a.joined_at).localeCompare(String(b.joined_at))), cloud: !!cloud };
}

export async function joinTournament(key, nickname, userId) {
  const local = loadLocal();
  const slot = local[key] || { entries: [] };
  if (!slot.entries.some((e) => e.nickname === nickname)) {
    slot.entries.push({ nickname, scores: {}, joined_at: new Date().toISOString() });
    saveLocal({ [key]: slot });
  }
  try {
    await supabase.from("tournament_entries")
      .upsert(userId ? { tournament_key: key, nickname, user_id: userId } : { tournament_key: key, nickname },
        { onConflict: "tournament_key,nickname", ignoreDuplicates: true });
  } catch { /* local fallback already saved */ }
}

export async function submitTourneyScore(key, nickname, round, score, userId) {
  if (!["qf", "sf", "f"].includes(round)) return 0;
  const clean = clampScore(score);
  const local = loadLocal();
  const slot = local[key] || { entries: [] };
  let mine = slot.entries.find((e) => e.nickname === nickname);
  if (!mine) { mine = { nickname, scores: {}, joined_at: new Date().toISOString() }; slot.entries.push(mine); }
  mine.scores = cleanScores(mine.scores);
  // First submitted score per round counts — no re-rolling a bad run.
  if (mine.scores[round] == null) mine.scores[round] = clean;
  saveLocal({ [key]: slot });
  try {
    const { data } = await supabase.from("tournament_entries").select("scores")
      .eq("tournament_key", key).eq("nickname", nickname).maybeSingle();
    const scores = cleanScores(data?.scores);
    if (scores[round] == null) {
      scores[round] = clean;
      if (data) {
        await supabase.from("tournament_entries").update({ scores })
          .eq("tournament_key", key).eq("nickname", nickname);
      } else {
        // Insert an empty entry first, then set the score: the v21 guard
        // trigger forces scores={} on insert so nobody can join with a
        // preset bracket. (Pre-v21 this works too.)
        const row = userId
          ? { tournament_key: key, nickname, user_id: userId, scores: {} }
          : { tournament_key: key, nickname, scores: {} };
        const { error } = await supabase.from("tournament_entries").insert(row);
        if (!error) {
          await supabase.from("tournament_entries").update({ scores })
            .eq("tournament_key", key).eq("nickname", nickname);
        } else {
          await supabase.from("tournament_entries")
            .upsert({ tournament_key: key, nickname, scores }, { onConflict: "tournament_key,nickname" });
        }
      }
    }
  } catch { /* local mirror kept */ }
  return mine.scores[round];
}

export function markStarted(key) {
  const local = loadLocal();
  const slot = local[key] || { entries: [] };
  if (!slot.startedAt) { slot.startedAt = Date.now(); saveLocal({ [key]: slot }); }
}
export function localStartedAt(key) { return loadLocal()[key]?.startedAt || 0; }

function hash(str) {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619); }
  return (h >>> 0) / 4294967295;
}
export function botRoundScore(key, botId, round) {
  const base = { qf: 1500, sf: 2200, f: 3000 }[round] || 1500;
  return Math.round(base * (0.55 + hash(`${key}:${botId}:${round}`) * 0.95));
}

const ROUNDS = ["qf", "sf", "f"];
export const ROUND_NAMES = { qf: "Quarter-final", sf: "Semi-final", f: "FINAL" };

/** Build the 8-player bracket. Real entries first (join order), labeled
 *  BOTs fill the rest once started (8 real, wait elapsed, or manual start). */
export function buildBracket(def, entries, { started = false } = {}) {
  const real = entries.slice(0, 8).map((e) => ({ nickname: e.nickname, scores: e.scores || {}, isBot: false }));
  const players = [...real];
  if (started) {
    let i = 0;
    while (players.length < 8 && i < BOTS.length * 3) {
      const b = BOTS[i % BOTS.length]; i++;
      if (players.some((p) => p.nickname === b.nickname)) continue;
      players.push({ nickname: b.nickname, emoji: b.emoji, isBot: true, botId: b.id, scores: {} });
    }
  }
  const seedOrder = [0, 7, 3, 4, 1, 6, 2, 5];
  const seeded = seedOrder.map((i) => players[i] || null);
  const scoreOf = (p, round) => {
    if (!p) return null;
    if (p.isBot) return botRoundScore(def.key, p.botId, round);
    const s = p.scores?.[round];
    return s == null ? null : clampScore(s);
  };
  const rounds = {};
  let current = [0, 1, 2, 3].map((m) => ({ a: seeded[m * 2], b: seeded[m * 2 + 1] }));
  for (const round of ROUNDS) {
    rounds[round] = current.map((match) => {
      const scoreA = scoreOf(match.a, round);
      const scoreB = scoreOf(match.b, round);
      let winner = null;
      if (match.a && match.b && scoreA != null && scoreB != null) {
        winner = scoreA === scoreB
          ? (hash(`${def.key}:${round}:${match.a.nickname}`) > 0.5 ? match.a : match.b)
          : scoreA > scoreB ? match.a : match.b;
      }
      return { ...match, round, scoreA, scoreB, winner };
    });
    current = [];
    for (let m = 0; m < rounds[round].length; m += 2) {
      current.push({ a: rounds[round][m].winner, b: rounds[round][m + 1]?.winner || null });
    }
  }
  const champion = rounds.f[0]?.winner || null;
  return { players, realCount: real.length, rounds, champion, started };
}

/** Where do I stand? Returns {state, round, opponent, placement}. */
export function myStanding(bracket, nickname) {
  if (!bracket.started) return { state: "waiting" };
  for (const round of ROUNDS) {
    for (const m of bracket.rounds[round]) {
      const me = m.a?.nickname === nickname ? m.a : m.b?.nickname === nickname ? m.b : null;
      if (!me) continue;
      const opp = me === m.a ? m.b : m.a;
      const myScore = me === m.a ? m.scoreA : m.scoreB;
      if (m.winner) {
        if (m.winner.nickname === nickname) {
          if (round === "f") return { state: "champion", placement: 1 };
          continue; // advanced — look at next round
        }
        return { state: "eliminated", placement: round === "f" ? 2 : round === "sf" ? 3 : 5, round, opponent: opp };
      }
      if (myScore == null) return { state: "play", round, opponent: opp };
      return { state: "waiting-opponent", round, opponent: opp, myScore };
    }
  }
  return { state: "spectator" };
}

// ---- 1v1 matchmaking queue (real registered players, coins only) ----
export async function fetchQueue(myNick) {
  try {
    const { data, error } = await supabase.from("challenges").select("*")
      .eq("status", "queue").order("created_at", { ascending: false }).limit(20);
    if (error || !data) return null;
    return data.filter((c) => c.from_nick !== myNick)
      .map((c) => ({ code: c.code, from: cleanNick(c.from_nick), stake: clampStake(c.stake), target: clampScore(c.target) }))
      .filter((c) => c.from && c.stake >= 1 && typeof c.code === "string" && c.code.length <= 20);
  } catch { return null; }
}
export async function joinQueue(code, nickname, stake, target, userId) {
  const row = { code, from_nick: nickname, stake: clampStake(stake), target: clampScore(target), status: "queue" };
  try {
    let { error } = await supabase.from("challenges")
      .insert(userId ? { ...row, from_user_id: userId } : row);
    if (error && userId) ({ error } = await supabase.from("challenges").insert(row)); // pre-v16 schema
    return !error;
  } catch { return false; }
}
/** Returns true only if the queue row was really deleted (still unmatched).
 *  Callers must refund the stake only then — refunding after someone has
 *  matched would mint coins. */
export async function leaveQueue(code) {
  try {
    const { data, error } = await supabase.from("challenges").delete()
      .eq("code", code).eq("status", "queue").select();
    return !error && data?.length > 0;
  } catch { return false; }
}
/** Atomic single-use claim of a queued battle: queue -> matched.
 *  Only one acceptor can win the transition; everyone else gets false. */
export async function acceptQueue(code, nickname, userId) {
  try {
    let { data, error } = await supabase.from("challenges")
      .update({ status: "matched", accepted_by_nick: nickname, accepted_by_user_id: userId || null })
      .eq("code", code).eq("status", "queue").select();
    if (error) { // pre-v16 schema fallback (status transition is still atomic)
      ({ data, error } = await supabase.from("challenges")
        .update({ status: "matched", winner: nickname })
        .eq("code", code).eq("status", "queue").select());
    }
    return !error && data?.length > 0;
  } catch { return false; }
}

/** Verify a friend-challenge link against the cloud row. Returns
 *  {ok:true, ch} with server values only when the challenge is still OPEN
 *  (single-use: claimed/matched/played/expired codes are dead),
 *  {ok:false, reason} if forged/missing/already played,
 *  or {ok:null} when the cloud is unreachable (caller caps the stake and
 *  still enforces the on-device single-use list). */
export async function verifyChallenge(code) {
  try {
    // v21: exact-code RPC only (open friend challenges are not listable).
    // Fall back to direct select only when the RPC is not installed yet.
    let data = null;
    const rpc = await supabase.rpc("verify_challenge", { p_code: code });
    if (!rpc.error) {
      data = Array.isArray(rpc.data) ? rpc.data[0] || null : rpc.data;
    } else if (["PGRST202", "42883"].includes(rpc.error.code) || /verify_challenge/.test(rpc.error.message || "")) {
      const direct = await supabase.from("challenges").select("*").eq("code", code).maybeSingle();
      if (direct.error) return { ok: null };
      data = direct.data;
    } else return { ok: null };
    if (!data) return { ok: false, reason: "missing" };
    const ch = { code: data.code, from: data.from_nick,
      stake: clampStake(data.stake), target: clampScore(data.target) };
    if (data.expires_at && Date.parse(data.expires_at) <= Date.now()) return { ok: false, reason: "expired", ch };
    if (data.status && data.status !== "open") return { ok: false, reason: "played", ch };
    return { ok: true, ch };
  } catch { return { ok: null }; }
}

/** Atomic single-use claim of a friend challenge: open -> claimed, bound to
 *  the acceptor's account. False = someone already claimed/played it (or
 *  the v16 RLS/trigger rejected the transition) — caller refunds the stake. */
export async function claimChallenge(code, nickname, userId) {
  try {
    let { data, error } = await supabase.from("challenges")
      .update({ status: "claimed", accepted_by_nick: nickname, accepted_by_user_id: userId || null })
      .eq("code", code).eq("status", "open").select();
    if (error) { // pre-v16 schema fallback: status-only transition
      ({ data, error } = await supabase.from("challenges")
        .update({ status: "claimed" }).eq("code", code).eq("status", "open").select());
    }
    return !error && data?.length > 0;
  } catch { return false; }
}

/** Settle a claimed/matched challenge exactly once: -> played.
 *  Best-effort record; the claim transition already consumed the code, so
 *  a failed settle can never make the challenge replayable. */
export async function settleChallenge(code, { nickname, score, won, from }) {
  if (!code) return false;
  const patch = { status: "played", winner: won ? nickname : from || null,
    result_score: clampScore(score), played_at: new Date().toISOString() };
  try {
    let { data, error } = await supabase.from("challenges").update(patch)
      .eq("code", code).in("status", ["claimed", "matched"])
      .eq("accepted_by_nick", nickname).select();
    if (error) {
      ({ data, error } = await supabase.from("challenges")
        .update({ status: "played", winner: patch.winner })
        .eq("code", code).in("status", ["claimed", "matched"]).select());
    }
    return !error && data?.length > 0;
  } catch { return false; }
}

export async function leaveTournament(key, nickname) {
  const local = loadLocal();
  const slot = local[key];
  let removed = false;
  if (slot?.entries?.some((e) => e.nickname === nickname)) {
    slot.entries = slot.entries.filter((e) => e.nickname !== nickname);
    saveLocal({ [key]: slot });
    removed = true;
  }
  try {
    const { data } = await supabase.from("tournament_entries").delete()
      .eq("tournament_key", key).eq("nickname", nickname).select();
    if (data?.length) removed = true;
  } catch { /* local removed */ }
  return removed;
}

export async function fetchChallengeStatus(code){
 try{ const {data,error}=await supabase.from("challenges").select("code,status,winner,stake,from_nick,accepted_by_nick").eq("code",code).maybeSingle();
  return error?null:data; }catch{ return null; }
}
