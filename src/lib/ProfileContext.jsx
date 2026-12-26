import { createContext, useCallback, useContext, useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { useAuth } from "@/lib/AuthContext";
import { NICK_KEY } from "@/lib/gameData";
import { normalizeNick, todayKey } from "@/lib/gameLogic";
import { DAILY_REWARDS, RUN_BONUS, activeEvent, dailyQuests, syncAchievements } from "@/lib/economy";
import { DISCOUNT_MS, discountedPrice } from "@/lib/discount";
import {
  createProfile,
  defaultProfile,
  deleteProfileRecord,
  findProfile,
  submitTournament,
  updateProfile,
  restoreProfileSnapshot,
} from "@/lib/profileApi";
import { isoWeekKey } from "@/lib/week";
import { saveRun } from "@/lib/leaderboard";
import { REWARDED_DAILY_CAP, AD_COIN_REWARD, AD_COIN_DAILY_CAP } from "@/lib/rewardedAds";
import { INVITE_TIERS, WHEEL_PRIZES } from "@/lib/maps";
import { fetchCloudProfile, upsertCloudProfile, deleteCloudProfile, signOutCloud, loadPendingRegistration, clearPendingRegistration } from "@/lib/account";
import { sendRegistrationEmail } from "@/lib/registrationEmail";
import { getLang, t } from "@/lib/i18n";

const ProfileContext = createContext(null);
const MARKETING_KEY = "imp10_marketing_opt_in";

function daysBetween(fromKey, toKey) {
  const from = Date.parse(`${fromKey}T00:00:00Z`);
  const to = Date.parse(`${toKey}T00:00:00Z`);
  if (!Number.isFinite(from) || !Number.isFinite(to)) return 0;
  return Math.round((to - from) / 86400000);
}

export function ProfileProvider({ children }) {
  const { user } = useAuth();
  const [profile, setProfile] = useState(null);
  const [ready, setReady] = useState(false);
  const ref = useRef(null);

  const patch = useCallback(async (patchObj) => {
    const cur = ref.current;
    if (!cur) return null;
    const next = { ...cur, ...patchObj };
    ref.current = next;
    setProfile(next);
    try {
      await updateProfile(cur.id, patchObj);
    } catch (e) {
      console.error("profile save failed", e);
    }
    return next;
  }, []);

  const load = useCallback(async (name, refBy) => {
    const clean = normalizeNick(name);
    if (clean.length < 2) return null;
    let p = await findProfile(clean);
    if (!p) p = await createProfile(clean, refBy || "");
    ref.current = p;
    setProfile(p);
    return p;
  }, []);

  useEffect(() => {
    (async () => {
      const stored = normalizeNick(window.localStorage.getItem(NICK_KEY) || "");
      if (stored) {
        try {
          await load(stored);
        } catch (e) {
          console.error("profile load failed", e);
        }
      }
      setReady(true);
    })();
  }, [load]);

  const startProfile = useCallback(
    async (name) => {
      const clean = normalizeNick(name);
      if (clean.length < 2) return null;
      window.localStorage.setItem(NICK_KEY, clean);
      const params = new URLSearchParams(window.location.search);
      const refBy = normalizeNick(params.get("ref") || "");
      const validRef = refBy && refBy !== clean ? refBy : "";
      const p = await load(clean, validRef);
      if (p && validRef && !p.ref_by) {
        await patch({ ref_by: validRef, coins: (p.coins || 0) + 250 });
        try {
          const inviter = await findProfile(validRef);
          if (inviter) {
            await updateProfile(inviter.id, { invites_count: Math.min(10, (inviter.invites_count || 0) + 1) });
          }
        } catch (e) {
          console.error(e);
        }
        toast("Invite bonus: +250 coins");
      }
      return p;
    },
    [load, patch],
  );

  // Signed-in player: restore cloud progress (any device), or claim the
  // local guest profile into the cloud on first sign-in.
  const cloudCheckedFor = useRef("");
  const cloudLoadedFor = useRef("");
  const [cloudTick, setCloudTick] = useState(0);
  useEffect(() => {
    if (!user || !ready) return;
    const key = user.id + ":" + (profile?.nickname || "");
    if (cloudCheckedFor.current === key) return;
    cloudCheckedFor.current = key;
    (async () => {
      try {
        const cloud = await fetchCloudProfile(user.id);
        if (cloud?.progress?.nickname) {
          const local = ref.current;
          // Merge: never lose newer local progress (coins/best) on restore.
          const merged = { ...cloud.progress };
          if (local && local.nickname === cloud.nickname) {
            for (const f of ["coins","gems","best_level","best_score","games_played","trophies"]) merged[f]=Math.max(Number(merged[f]||0),Number(local[f]||0));
          }
          const discountUntil = [merged.shop_discount_until, (local && local.nickname===cloud.nickname) ? local.shop_discount_until : null].filter(Boolean).sort().pop() || new Date(Date.now() + DISCOUNT_MS).toISOString();
          const restored = { ...merged, shop_discount_until: discountUntil, nickname: cloud.nickname, email: user.email || cloud.email, user_id: user.id, registered: true, marketing_opt_in: Boolean(cloud.marketing_opt_in) };
          const p = await restoreProfileSnapshot(restored);
          if (p) { window.localStorage.setItem(NICK_KEY, p.nickname); ref.current = p; setProfile(p); }
          clearPendingRegistration();
          cloudLoadedFor.current = user.id;
          upsertCloudProfile(user, restored).catch(()=>{});
          return;
        }
      } catch (e) {
        console.error("cloud profile load failed", e);
        // A fetch failure must not block first-time profile creation
        // forever (that left registered players with no profile row):
        // with a pending registration, fall through and try the upsert.
        if (!loadPendingRegistration()) { cloudCheckedFor.current=""; setTimeout(()=>setCloudTick(t=>t+1),3000); return; }
      }
      let pending = loadPendingRegistration();
      if (pending && pending.email && user.email && pending.email.toLowerCase() !== user.email.toLowerCase()) { clearPendingRegistration(); pending = null; }
      let cur = ref.current;
      if (!cur && pending?.nickname) {
        cur = await load(pending.nickname);
        if (cur) window.localStorage.setItem(NICK_KEY, cur.nickname);
      }
      if (!cur) {
        const base = normalizeNick((user.email||"player").split("@")[0]) || "player";
        cur = await load(base.length>=2?base:"player");
        if (cur) window.localStorage.setItem(NICK_KEY, cur.nickname);
      }
      if (!cur) return;
      let optIn = Boolean(pending?.optIn);
      try { optIn = optIn || window.localStorage.getItem(MARKETING_KEY) === "1"; } catch { /* storage unavailable */ }
      const patchObj = { user_id: user.id, email: user.email || "", registered: true, marketing_opt_in: Boolean(optIn || cur.marketing_opt_in) };
      if (!cur.shop_discount_until) patchObj.shop_discount_until = new Date(Date.now() + DISCOUNT_MS).toISOString();
      const next = await patch(patchObj);
      if (next) {
        try { await upsertCloudProfile(user, next); cloudLoadedFor.current = user.id; }
        catch(e){ console.error("cloud save failed",e); cloudCheckedFor.current=""; setTimeout(()=>setCloudTick(t=>t+1),3000); return; }
        if (pending && pending.mode !== "login") { sendRegistrationEmail({ nickname: next.nickname, email: user.email || next.email, optIn }).catch(() => {}); toast.success(t(getLang()||"en","wg_youreIn")); }
      }
      clearPendingRegistration();
    })();
  }, [user, ready, profile?.nickname, patch, load, cloudTick]);

  // Debounced cloud sync: every progress change is saved to the account,
  // localStorage stays as the on-device cache.
  useEffect(() => {
    if (!user || !profile || profile.user_id !== user.id) return;
    if (cloudLoadedFor.current !== user.id) return;
    const save = () => upsertCloudProfile(user, profile).catch((e) => console.error("cloud sync failed", e));
    const t = window.setTimeout(save, 800);
    const onHide = () => { if (document.visibilityState === "hidden") save(); };
    document.addEventListener("visibilitychange", onHide);
    window.addEventListener("pagehide", save);
    return () => { window.clearTimeout(t); document.removeEventListener("visibilitychange", onHide); window.removeEventListener("pagehide", save); };
  }, [user, profile]);

  /** Optional rewarded-video revive. Counts against the daily cap, never blocks play. */
  const claimRewardedRevive = useCallback(async () => {
    const cur = ref.current;
    if (!cur) return { ok: false, reason: "no-profile" };
    const today = todayKey();
    const used = cur.rewarded_hearts_date === today ? cur.rewarded_hearts_today || 0 : 0;
    if (used >= REWARDED_DAILY_CAP) return { ok: false, reason: "cap" };
    await patch({
      rewarded_hearts_today: used + 1,
      rewarded_hearts_date: today,
    });
    return { ok: true, remaining: REWARDED_DAILY_CAP - used - 1 };
  }, [patch]);

  const addCurrency = useCallback(
    ({ coins = 0, gems = 0 } = {}) => {
      const cur = ref.current;
      if (!cur) return;
      const patchObj = { coins: (cur.coins || 0) + coins };
      if (gems) {
        patchObj.gems = (cur.gems || 0) + gems;
        patchObj.gems_earned_total = (cur.gems_earned_total || 0) + gems;
      }
      return patch(patchObj);
    },
    [patch],
  );

  const spend = useCallback(
    async ({ coins = 0, gems = 0 } = {}) => {
      const cur = ref.current;
      coins = Math.max(0, Math.floor(Number(coins) || 0)); gems = Math.max(0, Math.floor(Number(gems) || 0));
      if (!cur) return false;
      if ((cur.coins || 0) < coins || (cur.gems || 0) < gems) return false;
      await patch({ coins: (cur.coins || 0) - coins, gems: (cur.gems || 0) - gems });
      return true;
    },
    [patch],
  );

  const consumeItem = useCallback(
    async (field, qty = 1) => {
      const cur = ref.current; qty = Math.max(1, Math.floor(Number(qty) || 1));
      if (!cur || (cur[field] || 0) < qty) return false;
      await patch({ [field]: (cur[field] || 0) - qty });
      return true;
    },
    [patch],
  );

  const addItem = useCallback(
    (field, qty = 1) => {
      const cur = ref.current;
      if (!cur) return;
      return patch({ [field]: (cur[field] || 0) + qty });
    },
    [patch],
  );

  const buyItem = useCallback(
    async (item) => {
      const cur = ref.current;
      if (!cur) return { ok: false, reason: "no-profile" };
      if (item.tournamentOnly) return { ok: false, reason: "tournament" };
      if (item.bossOnly) return { ok: false, reason: "boss" };
      if (item.chestOnly) return { ok: false, reason: "chest" };
      if (item.starter) return { ok: false, reason: "owned" };
      if (item.kind==="skin" && (cur.owned_skins||[]).includes(item.id)) return { ok:false, reason:"owned" };
      if (item.kind==="frame" && (cur.owned_frames||[]).includes(item.id)) return { ok:false, reason:"owned" };
      if (item.kind==="effect" && (cur.owned_effects||[]).includes(item.id)) return { ok:false, reason:"owned" };
      const field = item.currency === "gems" ? "gems" : "coins";
      const cost = discountedPrice(item.price || 0, cur);
      if ((cur[field] || 0) < cost) return { ok: false, reason: "funds", field, cost };
      const patchObj = { [field]: cur[field] - cost };
      if (item.kind === "upgrade") {
        if ((cur.max_hearts || 3) !== item.from) return { ok: false, reason: "locked" };
        patchObj.max_hearts = item.to;
      }
      if (item.kind === "powerup") patchObj[item.field] = (cur[item.field] || 0) + 1;
      if (item.kind === "skin") {
        patchObj.owned_skins = [...(cur.owned_skins || []), item.id];
        patchObj.equipped_skin = item.id;
      }
      if (item.kind === "frame") {
        patchObj.owned_frames = [...(cur.owned_frames || []), item.id];
        patchObj.equipped_frame = item.id;
      }
      if (item.kind === "effect") {
        patchObj.owned_effects = [...(cur.owned_effects || []), item.id];
        patchObj.equipped_effect = item.id;
      }
      await patch(patchObj);
      return { ok: true, paid: cost };
    },
    [patch],
  );

  const equip = useCallback(
    (item) => {
      const cur = ref.current;
      if (!cur) return;
      if (item.kind === "skin") return patch({ equipped_skin: item.id });
      if (item.kind === "frame") return patch({ equipped_frame: item.id });
      if (item.kind === "effect") return patch({ equipped_effect: item.id });
      return null;
    },
    [patch],
  );

  const grantCosmetic = useCallback(
    async (id) => {
      const cur = ref.current;
      if (!cur) return { ok: false };
      const list = id.startsWith("frame_")
        ? cur.owned_frames
        : id.startsWith("effect_")
          ? cur.owned_effects
          : cur.owned_skins;
      if ((list || []).includes(id)) {
        await addCurrency({ coins: 150 });
        return { ok: true, converted: true };
      }
      if (id.startsWith("frame_")) {
        await patch({ owned_frames: [...(cur.owned_frames || []), id] });
      } else if (id.startsWith("effect_")) {
        await patch({ owned_effects: [...(cur.owned_effects || []), id] });
      } else {
        await patch({ owned_skins: [...(cur.owned_skins || []), id] });
      }
      return { ok: true };
    },
    [patch, addCurrency],
  );

  const claimDaily = useCallback(async () => {
    const cur = ref.current;
    if (!cur) return { ok: false };
    const today = todayKey();
    if (cur.last_daily_claim === today) return { ok: false, reason: "claimed" };

    const gap = daysBetween(cur.last_daily_claim, today);
    const freezes = cur.streak_freezes || 0;
    const hadStreak = (cur.daily_streak || 0) > 0;
    let streak = 1;
    let usedFreeze = false;

    if (gap === 1) streak = (cur.daily_streak || 0) + 1;
    else if (gap === 2 && hadStreak && freezes > 0) {
      streak = (cur.daily_streak || 0) + 1;
      usedFreeze = true;
    }

    const day = ((streak - 1) % 7) + 1;
    const reward = DAILY_REWARDS[day - 1];
    const patchObj = {
      last_daily_claim: today,
      daily_streak: streak,
      coins: (cur.coins || 0) + (reward.coins || 0),
    };
    if (reward.gems) {
      patchObj.gems = (cur.gems || 0) + reward.gems;
      patchObj.gems_earned_total = (cur.gems_earned_total || 0) + reward.gems;
    }
    if (reward.freeze) patchObj.streak_freezes = freezes + reward.freeze;
    if (usedFreeze) patchObj.streak_freezes = Math.max(0, (patchObj.streak_freezes ?? freezes) - 1);
    await patch(patchObj);
    return { ok: true, reward, day, usedFreeze, streak };
  }, [patch]);

  const claimMission = useCallback(
    async (mission) => {
      const cur = ref.current;
      if (!cur) return { ok: false };
      if ((cur.missions_claimed || []).includes(mission.id)) return { ok: false, reason: "claimed" };
      const value = mission.metric === "skins" ? (cur.owned_skins || []).length : cur[mission.metric] || 0;
      if (value < mission.target) return { ok: false, reason: "progress" };
      const patchObj = {
        missions_claimed: [...(cur.missions_claimed || []), mission.id],
        coins: (cur.coins || 0) + (mission.coins || 0),
      };
      if (mission.gems) {
        patchObj.gems = (cur.gems || 0) + mission.gems;
        patchObj.gems_earned_total = (cur.gems_earned_total || 0) + mission.gems;
      }
      await patch(patchObj);
      return { ok: true };
    },
    [patch],
  );

  const recordRun = useCallback(
    async (run) => {
      const cur = ref.current;
      if (!cur) return null;
      const map = Math.min(10, Math.max(1, run.map || 1));
      const ev = activeEvent();
      const coinsGained = Math.round(((run.coinsEarned || 0) + RUN_BONUS(run.level || 0, map)) * (ev?.coinMult || 1)) + (run.botBeaten ? 60 : 0);
      let gemsGained = 0;
      const patchObj = {
        games_played: (cur.games_played || 0) + 1,
        levels_passed_total: (cur.levels_passed_total || 0) + (run.levelsPassed || 0),
        coins: (cur.coins || 0) + coinsGained,
      };
      if ((run.level || 0) > (cur.best_level || 0)) {
        patchObj.best_level = run.level;
        if (run.level >= 5 && (cur.best_level || 0) < 5) gemsGained += 2;
      }
      if ((run.score || 0) > (cur.best_score || 0)) patchObj.best_score = run.score;
      if (run.won) {
        patchObj.bosses_beaten = (cur.bosses_beaten || 0) + 1;
        gemsGained += 4;
        if (!(cur.owned_frames || []).includes("frame_crown")) {
          patchObj.owned_frames = [...(cur.owned_frames || []), "frame_crown"];
          patchObj.equipped_frame = "frame_crown";
        }
      }
      if (run.botBeaten) patchObj.bots_beaten = (cur.bots_beaten || 0) + 1;
      patchObj.map_progress = { ...(cur.map_progress || {}), [map]: Math.max((cur.map_progress || {})[map] || 0, run.won ? 10 : run.level || 0) };
      patchObj.current_map = map;
      if (run.won && map < 10 && (cur.unlocked_map || 1) < map + 1) {
        patchObj.unlocked_map = map + 1;
        patchObj.current_map = map + 1;
        gemsGained += 3;
        toast.success(`🗺️ MAP ${map + 1} UNLOCKED!`, { description: "It only gets worse from here." });
      }
      if (gemsGained) {
        patchObj.gems = (cur.gems || 0) + gemsGained;
        patchObj.gems_earned_total = (cur.gems_earned_total || 0) + gemsGained;
      }

      if (run.mode === "daily" && cur.daily_run_date !== todayKey()) {
        patchObj.daily_run_date = todayKey();
        patchObj.coins = (patchObj.coins || cur.coins || 0) + 100;
        toast.success("📅 Daily challenge bonus: +100 🪙");
      }
      const dq = cur.daily_quests?.date === todayKey() ? cur.daily_quests
        : { date: todayKey(), runs: 0, levels: 0, bestScore: 0, bestLevel: 0, claimed: [] };
      patchObj.daily_quests = {
        ...dq, runs: dq.runs + 1, levels: dq.levels + (run.levelsPassed || 0),
        bestScore: Math.max(dq.bestScore, run.score || 0), bestLevel: Math.max(dq.bestLevel, run.level || 0),
      };
      let merged = await patch(patchObj);
      const sync = syncAchievements(merged);
      if (sync) {
        merged = await patch(sync.patch);
        sync.unlocked.forEach((a) => toast.success(`Achievement: ${a.title}`, { description: a.desc }));
      }

      // Tournaments are for registered players only.
      if (cur.user_id) {
        try {
          await submitTournament(cur.nickname, isoWeekKey(new Date()), run.score || 0, run.level || 0);
        } catch (e) {
          console.error("tournament submit failed", e);
        }
      }

      try {
        await saveRun({
          nickname: cur.nickname,
          level: run.level || 0,
          score: run.score || 0,
          bestStreak: run.bestStreak || 0,
          mode: run.mode || "classic",
          runDate: todayKey(),
        });
      } catch (e) {
        console.error("leaderboard save failed", e);
      }

      return { coins: coinsGained, gems: gemsGained, unlocked: sync?.unlocked || [] };
    },
    [patch],
  );

  const spinWheel = useCallback(async (viaAd = false) => {
    const cur = ref.current; if (!cur) return { ok: false };
    const last = Date.parse(cur.wheel_last_at || "");
    if (!viaAd && Number.isFinite(last) && Date.now() - last < 86400000) return { ok: false, reason: "cooldown", nextAt: last + 86400000 };
    if (viaAd && cur.wheel_ad_date === todayKey()) return { ok: false, reason: "ad-cap" };
    const total = WHEEL_PRIZES.reduce((s, p) => s + p.weight, 0);
    let r = Math.random() * total; let idx = 0;
    for (let i = 0; i < WHEEL_PRIZES.length; i++) { r -= WHEEL_PRIZES[i].weight; if (r <= 0) { idx = i; break; } }
    const prize = WHEEL_PRIZES[idx];
    const patchObj = viaAd ? { wheel_ad_date: todayKey() } : { wheel_last_at: new Date().toISOString() };
    if (prize.coins) patchObj.coins = (cur.coins || 0) + prize.coins;
    if (prize.gems) { patchObj.gems = (cur.gems || 0) + prize.gems; patchObj.gems_earned_total = (cur.gems_earned_total || 0) + prize.gems; }
    if (prize.extra_lives) patchObj.extra_lives = (cur.extra_lives || 0) + 1;
    if (prize.skin) {
      const pool = ["synthwave", "toxic"].filter((s) => !(cur.owned_skins || []).includes(s));
      if (pool.length) patchObj.owned_skins = [...(cur.owned_skins || []), pool[0]];
      else patchObj.coins = (cur.coins || 0) + 500;
    }
    await patch(patchObj);
    return { ok: true, prize, idx };
  }, [patch]);

  const claimInviteTier = useCallback(async (tier) => {
    const cur = ref.current; if (!cur) return { ok: false };
    if ((cur.invites_count || 0) < tier || (cur.invite_claimed || []).includes(tier)) return { ok: false };
    const reward = INVITE_TIERS[tier - 1];
    await patch({ invite_claimed: [...(cur.invite_claimed || []), tier], coins: (cur.coins || 0) + reward });
    return { ok: true, reward };
  }, [patch]);

  const claimAdCoins = useCallback(async () => {
    const cur = ref.current; if (!cur) return { ok: false };
    const today = todayKey();
    const used = cur.ad_coins_date === today ? cur.ad_coins_today || 0 : 0;
    if (used >= AD_COIN_DAILY_CAP) return { ok: false, reason: "cap" };
    await patch({ ad_coins_today: used + 1, ad_coins_date: today, coins: (cur.coins || 0) + AD_COIN_REWARD });
    return { ok: true, reward: AD_COIN_REWARD, remaining: AD_COIN_DAILY_CAP - used - 1 };
  }, [patch]);

  const claimDailyQuest = useCallback(async (quest) => {
    const cur = ref.current; if (!cur) return { ok: false };
    const dq = cur.daily_quests;
    if (!dq || dq.date !== todayKey() || (dq.claimed || []).includes(quest.id)) return { ok: false };
    if ((dq[quest.metric] || 0) < quest.target) return { ok: false, reason: "progress" };
    await patch({
      daily_quests: { ...dq, claimed: [...(dq.claimed || []), quest.id] },
      coins: (cur.coins || 0) + (quest.coins || 0),
      gems: (cur.gems || 0) + (quest.gems || 0),
    });
    return { ok: true };
  }, [patch]);

  const setCurrentMap = useCallback((m) => {
    const cur = ref.current; if (!cur) return;
    const map = Math.min(cur.unlocked_map || 1, Math.max(1, m));
    return patch({ current_map: map });
  }, [patch]);

  const resetProfile = useCallback(async () => {
    const cur = ref.current;
    if (!cur) return;
    const fresh = defaultProfile(cur.nickname, "");
    if (cur.user_id) {
      fresh.user_id = cur.user_id;
      fresh.email = cur.email;
      fresh.registered = true;
      fresh.shop_discount_until = cur.shop_discount_until;
    }
    await patch(fresh);
  }, [patch]);

  const setPref = useCallback((key, value) => patch({ [key]: value }), [patch]);

  /** Data deletion on request: removes the stored profile and clears this device. */
  const deleteProfile = useCallback(async () => {
    const cur = ref.current;
    if (!cur) return false;
    try {
      await deleteProfileRecord(cur.id);
    } catch (e) {
      console.error("profile delete failed", e);
      return false;
    }
    try {
      window.localStorage.removeItem(NICK_KEY);
    } catch {
      /* storage unavailable */
    }
    // Delete the cloud profile row + sign out. (Removing the underlying
    // auth identity itself requires a server admin key; see Privacy/Deletion
    // pages - the email record can be erased on request to the contact.)
    try { if (cur.user_id) await deleteCloudProfile(cur.user_id); } catch (e) { console.error("cloud delete failed", e); }
    await signOutCloud();
    try{ ["imp10_account","imp10_marketing_opt_in","imp10_registered_email","imp10_pending_reg"].forEach(k=>window.localStorage.removeItem(k)); }catch{ /* ignore */ }
    ref.current = null;
    setProfile(null);
    return true;
  }, []);

  const restoreAccount = useCallback(async (snapshot)=>{
    const p=await restoreProfileSnapshot(snapshot);
    if(p){ window.localStorage.setItem(NICK_KEY,p.nickname); ref.current=p; setProfile(p); }
    return p;
  },[]);
  const value = {
    profile, restoreAccount,
    ready,
    startProfile,
    deleteProfile,
    claimRewardedRevive,
    addCurrency,
    spend,
    addItem,
    consumeItem,
    buyItem,
    equip,
    grantCosmetic,
    claimDaily,
    claimMission,
    recordRun,
    resetProfile,
    setPref, spinWheel, claimInviteTier, claimAdCoins, setCurrentMap, claimDailyQuest,
  };

  return <ProfileContext.Provider value={value}>{children}</ProfileContext.Provider>;
}

export function useProfile() {
  const ctx = useContext(ProfileContext);
  if (!ctx) throw new Error("useProfile must be used inside ProfileProvider");
  return ctx;
}