// Knockout tournaments vs real players (async) + 1v1 matchmaking queue.
// Real entries live in Supabase `tournament_entries`. Once
// supabase-tournament-bracket-v35.sql runs, the bracket is
// server-authoritative (join/start/submit/leave/bracket RPCs: max 8
// real entries, server seeding + labeled BOT slots, validated round
// scores). Before that SQL runs — RPC-missing fallback — or for
// guests, the old local/direct-write bracket with clearly labeled BOT
// opponents keeps the mode playable.
// Prizes are in-game coins/gems/trophies only. No real money, ever.
import { supabase } from "./supabase.js";
import { BOTS } from "./bots.js";
import { isoWeekKey } from "./week.js";
import { normalizeNick, todayKey } from "./gameLogic.js";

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
// Cloud nicknames are untrusted text: strip control/bidi spoofing
// characters exactly like a locally-chosen nickname.
const cleanNick = (n) => (typeof n === "string" ? normalizeNick(n) : "");
const cleanScores = (scores) => {
  const out = {};
  if (scores && typeof scores === "object") {
    for (const r of ["qf", "sf", "f"]) if (scores[r] != null) out[r] = clampScore(scores[r]);
  }
  return out;
};

// Mirrors the server start eligibility in start_tournament (and
// WAIT_MS in the tournament route): BOTs fill empty slots after this.
export const TOURNAMENT_WAIT_MS = 10 * 60 * 1000;

// v35 RPCs are absent until the owner runs the SQL: PostgREST reports
// PGRST202, Postgres 42883 (same pattern as verifyChallenge below).
const rpcMissing = (error, fn) =>
  !!error && (["PGRST202", "42883"].includes(error.code)
    || new RegExp(fn).test(error.message || ""));
const normalizeEntry = (e) => ({
  nickname: cleanNick(e?.nickname),
  scores: cleanScores(e?.scores),
  joined_at: typeof e?.joined_at === "string" ? e.joined_at : new Date().toISOString(),
  seed: Number.isInteger(e?.seed) && e.seed >= 1 && e.seed <= 8 ? e.seed : null,
  is_bot: e?.is_bot === true,
  bot_id: typeof e?.bot_id === "string" ? e.bot_id : null,
  placement: [1, 2, 3, 5].includes(e?.placement) ? e.placement : null,
});

const LOCAL_KEY = "imp10_tournaments";
function loadLocal() {
  try { const v=JSON.parse(window.localStorage.getItem(LOCAL_KEY)); return v&&typeof v==="object"&&!Array.isArray(v)?v:{}; } catch { return {}; }
}
function saveLocal(patch) {
  const next = { ...loadLocal(), ...patch };
  try { window.localStorage.setItem(LOCAL_KEY, JSON.stringify(next)); } catch { /* ignore */ }
  return next;
}

function mirrorLocalEntry(key, nickname) {
  const local = loadLocal();
  const slot = local[key] || { entries: [] };
  if (!slot.entries.some((e) => e.nickname === nickname)) {
    slot.entries.push({ nickname, scores: {}, joined_at: new Date().toISOString() });
    saveLocal({ [key]: slot });
  }
}
function mirrorLocalScore(key, nickname, round, score) {
  const local = loadLocal();
  const slot = local[key] || { entries: [] };
  let mine = slot.entries.find((e) => e.nickname === nickname);
  if (!mine) { mine = { nickname, scores: {}, joined_at: new Date().toISOString() }; slot.entries.push(mine); }
  mine.scores = cleanScores(mine.scores);
  // First submitted score per round counts — no re-rolling a bad run.
  if (mine.scores[round] == null) mine.scores[round] = score;
  saveLocal({ [key]: slot });
  return mine.scores[round];
}
async function hasSession() {
  try {
    const { data } = await supabase.auth.getSession();
    return !!data?.session?.user;
  } catch { return false; }
}

/** Entries for a cup. Post-v35 the server bracket is authoritative
 *  (seeded entries incl. labeled BOT rows); a waiting bracket whose
 *  wait elapsed (or that is full with legacy entries) is started
 *  server-side here, mirroring the old client-side start conditions.
 *  Guests keep their local BOT bracket. Pre-v35 (RPC missing) this is
 *  exactly the old local+cloud merge. */
export async function fetchEntries(key) {
  const local = loadLocal()[key]?.entries || [];
  let bracket = null;
  try {
    const { data, error } = await supabase.rpc("get_tournament_bracket", { p_key: key });
    if (!error && data && data.ok !== false && Array.isArray(data.entries)) bracket = data;
  } catch { /* fall through to legacy read */ }
  if (bracket) {
    let entries = bracket.entries.map(normalizeEntry).filter((e) => e.nickname);
    const localOnly = local.filter(
      (e) => e?.nickname && !entries.some((s) => s.nickname === e.nickname));
    if (localOnly.length && !(await hasSession())) {
      // Guest with a local entry: keep the playable local bracket
      // (real server entries unseeded + my local entry + client BOTs).
      const merged = new Map();
      for (const e of entries.filter((s) => !s.is_bot)) {
        merged.set(e.nickname, { ...e, seed: null, placement: null });
      }
      for (const e of local) {
        const n = normalizeEntry(e);
        if (n.nickname) merged.set(n.nickname, { ...merged.get(n.nickname), ...n, seed: null });
      }
      return {
        entries: [...merged.values()].sort((a, b) => String(a.joined_at).localeCompare(String(b.joined_at))),
        cloud: true, server: false, status: bracket.status,
      };
    }
    const real = entries.filter((e) => !e.is_bot);
    const firstJoin = real.length ? Date.parse(real[0].joined_at) : 0;
    if (bracket.status === "waiting" && real.length > 0
        && (real.length >= 8 || (firstJoin > 0 && Date.now() - firstJoin > TOURNAMENT_WAIT_MS))
        && await hasSession()) {
      try {
        const started = await supabase.rpc("start_tournament", { p_key: key, p_manual: false });
        if (!started.error && started.data?.ok) {
          const again = await supabase.rpc("get_tournament_bracket", { p_key: key });
          if (!again.error && again.data?.ok !== false && Array.isArray(again.data?.entries)) {
            bracket = again.data;
            entries = bracket.entries.map(normalizeEntry).filter((e) => e.nickname);
          }
        }
      } catch { /* next poll retries the start */ }
    }
    return {
      entries, cloud: true, server: true, status: bracket.status,
      started: bracket.status !== "waiting",
      champion: bracket.champion || null,
    };
  }
  let cloud = null;
  try {
    const { data, error } = await supabase
      .from("tournament_entries").select("*").eq("tournament_key", key)
      .order("joined_at", { ascending: true }).limit(64);
    if (!error && Array.isArray(data)) cloud = data;
  } catch { /* table not created yet */ }
  const byNick = new Map();
  for (const e of [...local, ...(cloud || [])]) {
    const n = normalizeEntry(e);
    if (!n.nickname) continue;
    const prev = byNick.get(n.nickname);
    byNick.set(n.nickname, {
      ...prev, ...n,
      scores: { ...(prev?.scores || {}), ...n.scores },
      joined_at: prev?.joined_at || n.joined_at,
      seed: n.seed ?? prev?.seed ?? null,
      is_bot: n.is_bot || prev?.is_bot || false,
      bot_id: n.bot_id || prev?.bot_id || null,
    });
  }
  return { entries: [...byNick.values()].sort((a, b) => String(a.joined_at).localeCompare(String(b.joined_at))), cloud: !!cloud, server: false };
}

/** Join a cup. Returns {ok, reason?, status?, realCount?}: post-v35
 *  the server rejects a 9th real entry ('full') or a started bracket
 *  ('started') and the caller refunds the entry coins — nobody pays
 *  to spectate. Guests join the local bracket; pre-v35 this is the
 *  old local+direct-upsert behaviour and always reports ok. */
export async function joinTournament(key, nickname, userId) {
  if (!userId) {
    mirrorLocalEntry(key, nickname);
    return { ok: true, local: true };
  }
  let missing = false;
  for (let attempt = 0; attempt < 2 && !missing; attempt++) {
    try {
      const { data, error } = await supabase.rpc("join_tournament", { p_key: key });
      if (!error && data) {
        if (data.ok) mirrorLocalEntry(key, nickname);
        return { ok: data.ok === true, reason: data.reason || null,
          status: data.status || null, realCount: data.real_count ?? null,
          alreadyJoined: data.already_joined === true };
      }
      missing = rpcMissing(error, "join_tournament");
    } catch { /* retry once, then refund-safe failure below */ }
  }
  if (!missing) {
    // Transient failure: report not-joined so the caller refunds.
    // (A join that secretly landed shows up as already-joined on the
    // next refresh; paying to spectate is the worse failure.)
    return { ok: false, reason: "network" };
  }
  mirrorLocalEntry(key, nickname);
  try {
    await supabase.from("tournament_entries")
      .upsert({ tournament_key: key, nickname, user_id: userId },
        { onConflict: "tournament_key,nickname", ignoreDuplicates: true });
  } catch { /* local fallback already saved */ }
  return { ok: true, legacy: true };
}

/** Start a cup now (manual "Start now"). Post-v35 the server locks
 *  entries, seeds them and fills labeled BOT slots; guests and the
 *  pre-v35 fallback start the local bracket as before. */
export async function startTournament(key, userId) {
  if (!userId) {
    markStarted(key);
    return { ok: true, local: true };
  }
  try {
    const { data, error } = await supabase.rpc("start_tournament",
      { p_key: key, p_manual: true });
    if (!error && data) {
      if (data.ok) markStarted(key);
      return { ok: data.ok === true, reason: data.reason || null,
        status: data.status || null };
    }
    if (!rpcMissing(error, "start_tournament")) {
      return { ok: false, reason: "network" };
    }
  } catch { return { ok: false, reason: "network" }; }
  markStarted(key);
  return { ok: true, legacy: true };
}

async function submitLegacyScore(key, nickname, round, clean, userId) {
  const stored = mirrorLocalScore(key, nickname, round, clean);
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
  return stored;
}

/** Submit a round score; returns the stored score for that round.
 *  Post-v35 the server validates ownership/round/advancement and
 *  first-score-only: a rejected submission (not in that round, not
 *  started) stores nothing locally either and returns 0, an
 *  already-submitted round returns the original score. Guests and
 *  the pre-v35 fallback keep the old behaviour. */
export async function submitTourneyScore(key, nickname, round, score, userId) {
  if (!["qf", "sf", "f"].includes(round)) return 0;
  const clean = clampScore(score);
  if (!userId) return submitLegacyScore(key, nickname, round, clean, userId);
  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      const { data, error } = await supabase.rpc("submit_tournament_score",
        { p_key: key, p_round: round, p_score: clean });
      if (!error && data) {
        if (data.ok) return mirrorLocalScore(key, nickname, round, clampScore(data.score ?? clean));
        if (data.reason === "already_submitted") {
          return mirrorLocalScore(key, nickname, round, clampScore(data.score));
        }
        return 0;
      }
      if (rpcMissing(error, "submit_tournament_score")) {
        return submitLegacyScore(key, nickname, round, clean, userId);
      }
    } catch { /* retry once below */ }
  }
  return 0;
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

/** Build the 8-player bracket. Post-v35 the server assigns seeds and
 *  labeled BOT slots at start: when 8 seeded entries are present they
 *  ARE the bracket (unseeded overflow spectates), whatever the local
 *  started flag says. Otherwise the legacy bracket: real entries
 *  first (join order), labeled BOTs fill the rest once started
 *  (8 real, wait elapsed, or manual start). */
export function buildBracket(def, entries, { started = false } = {}) {
  const serverSeeded = entries
    .filter((e) => Number.isInteger(e?.seed) && e.seed >= 1 && e.seed <= 8)
    .sort((a, b) => a.seed - b.seed);
  let players;
  let realCount;
  if (serverSeeded.length === 8) {
    players = serverSeeded.map((e) => ({
      nickname: e.nickname, scores: e.scores || {}, seed: e.seed,
      isBot: e.is_bot === true, botId: e.bot_id || null,
      emoji: BOTS.find((b) => b.id === e.bot_id)?.emoji,
      placement: e.placement ?? null,
    }));
    realCount = players.filter((p) => !p.isBot).length;
    started = true;
  } else {
    const real = entries.filter((e) => !e.is_bot).slice(0, 8)
      .map((e) => ({ nickname: e.nickname, scores: e.scores || {}, isBot: false }));
    realCount = real.length;
    players = [...real];
    if (started) {
      let i = 0;
      while (players.length < 8 && i < BOTS.length * 3) {
        const b = BOTS[i % BOTS.length]; i++;
        if (players.some((p) => p.nickname === b.nickname)) continue;
        players.push({ nickname: b.nickname, emoji: b.emoji, isBot: true, botId: b.id, scores: {} });
      }
    }
  }
  const seedOrder = [0, 7, 3, 4, 1, 6, 2, 5];
  const seeded = seedOrder.map((i) => players[i] || null);
  const scoreOf = (p, round) => {
    if (!p) return null;
    const s = p.scores?.[round];
    if (s != null) return clampScore(s); // incl. server-preset BOT scores
    if (p.isBot) return botRoundScore(def.key, p.botId, round);
    return null;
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
  return { players, realCount, rounds, champion, started };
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
    const ch = { code: String(data.code || code).slice(0, 20), from: cleanNick(data.from_nick),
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

/** Leave a cup; true only when the entry was really removed, so the
 *  caller refunds the entry coins exactly then. Post-v35 the server
 *  allows leaving only before start (or unseeded legacy overflow)
 *  with no scores — a rejection keeps the local entry and the coins
 *  stay spent. Guests leave their local bracket; pre-v35 the old
 *  direct delete applies. */
export async function leaveTournament(key, nickname) {
  const removeLocal = () => {
    const local = loadLocal();
    const slot = local[key];
    if (!slot?.entries?.some((e) => e.nickname === nickname)) return false;
    slot.entries = slot.entries.filter((e) => e.nickname !== nickname);
    saveLocal({ [key]: slot });
    return true;
  };
  try {
    const { data, error } = await supabase.rpc("leave_tournament", { p_key: key });
    if (!error && data) {
      if (data.ok) { removeLocal(); return true; }
      // Guest local bracket, or no server entry behind my local mirror
      // (e.g. an earlier leave landed but its response was lost):
      // removing the mirror and refunding is the safe side.
      if (data.reason === "auth_required" || data.reason === "not_joined") {
        return removeLocal();
      }
      return false;
    }
    if (!rpcMissing(error, "leave_tournament")) return false;
  } catch { return false; }
  let removed = removeLocal();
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
