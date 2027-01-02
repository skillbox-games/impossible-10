import { createContext, useCallback, useContext, useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { useAuth } from "@/lib/AuthContext";
import { NICK_KEY } from "@/lib/gameData";
import { normalizeNick, resetCountdown, todayKey, validateNickname, nicknameChangeCost } from "@/lib/gameLogic";
import { applyTrophies, rankFor, trophyDelta } from "@/lib/progression";
import { BOT_BONUS, BOT_BONUS_DAILY_CAP, BOSS_GEMS_FIRST, BOSS_GEMS_REPEAT, DAILY_REWARDS, MISSIONS, RUN_BONUS, SHOP_INDEX, MAX_HEART_UPGRADES, PASS_TIERS, activeEvent, comebackBonus, dailyQuests, retentionStrip, streakMilestone, syncAchievements } from "@/lib/economy";
import { DISCOUNT_MS, discountedPrice } from "@/lib/discount";
import {
  createProfile,
  defaultProfile,
  deleteProfileRecord,
  findProfile,
  submitTournament,
  updateProfile,
  restoreProfileSnapshot,
  normalizeProfile,
  renameProfileRecord,
} from "@/lib/profileApi";
import { isoWeekKey } from "@/lib/week";
import { saveRun, renameLeaderboardRows } from "@/lib/leaderboard";
import { BOTS } from "@/lib/bots";
import { REWARDED_DAILY_CAP, AD_COIN_REWARD, AD_COIN_DAILY_CAP } from "@/lib/rewardedAds";
import { INVITE_TIERS, WHEEL_PRIZES } from "@/lib/maps";
import { fetchCloudProfile, upsertCloudProfile, deleteCloudProfile, deleteCloudSocialData, signOutCloud, loadPendingRegistration, clearPendingRegistration, nicknameTaken, claimReferral, myReferralCount, isNicknameConflict } from "@/lib/account";
import { deviceNicknames, rememberDeviceNickname, referralBonusClaimedOnDevice, markReferralBonusClaimedOnDevice, loadSocial, saveSocial } from "@/lib/social";
import { sendRegistrationEmail } from "@/lib/registrationEmail";
import { CARDS, MAX_CARD_COPIES, consumeEquippedCards, addCardCopies } from "@/lib/cards";
import { EVENT_ENTRY, EVENT_ENTRY_KEY, EVENT_GIFT_COINS, EVENT_WIN_KEY, canClaimEventEntry, canClaimEventGift, canClaimEventWin, eventWinPrize, tEvent } from "@/lib/saturdayEvent";
import { isAdminNick } from "@/lib/admin";
import { TROPHY_ROAD } from "@/lib/tournaments";
import { getLang, t } from "@/lib/i18n";
import { t2 } from "@/lib/i18n2";
import { t4 } from "@/lib/i18n4";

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
    // Nickname is bound to the account: no generic patch may rename a
    // profile. The only rename path is changeNickname below (Settings),
    // after validation, uniqueness and gem-cost checks.
    if (patchObj.nickname && cur.nickname && patchObj.nickname.toLowerCase() !== cur.nickname.toLowerCase()) {
      patchObj = { ...patchObj }; delete patchObj.nickname;
    }
    if (cur.user_id && patchObj.user_id && patchObj.user_id !== cur.user_id) {
      patchObj = { ...patchObj }; delete patchObj.user_id;
    }
    // Normalize the merged profile: in-memory, localStorage and the cloud
    // copy must never diverge (negative/fractional/huge/unknown values
    // used to live on in memory and sync to the cloud).
    const next = { ...normalizeProfile({ ...cur, ...patchObj, nickname: cur.nickname }, cur.nickname), id: cur.id };
    ref.current = next;
    setProfile(next);
    try {
      await updateProfile(cur.id, next);
    } catch (e) {
      console.error("profile save failed", e);
    }
    return next;
  }, []);

  // Unlock achievements right away (streak/rich/card badges used to wait
  // until the next run finished) and toast each new badge.
  const syncAchievementsNow = useCallback(async (merged) => {
    const sync = syncAchievements(merged || ref.current);
    if (!sync) return merged || ref.current;
    const next = await patch(sync.patch);
    sync.unlocked.forEach((a) => toast.success(t2(getLang() || "en", "achievementToast", { title: t2(getLang() || "en", "ach_" + a.id + "_title") }), { description: t2(getLang() || "en", "ach_" + a.id + "_desc") }));
    return next;
  }, [patch]);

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
      try {
        const stored = normalizeNick(window.localStorage.getItem(NICK_KEY) || "");
        if (stored) await load(stored);
      } catch (e) {
        console.error("profile load failed", e);
      } finally {
        // PLAY gates on `ready`: it must flip even if storage throws,
        // or the game can never start.
        setReady(true);
      }
    })();
  }, [load]);

  const startProfile = useCallback(
    async (name) => {
      const clean = normalizeNick(name);
      if (clean.length < 2) return null;
      // Same nickname rules as Settings rename (reserved/profanity/bot
      // names) for NEW names; an existing profile on this device keeps
      // its name even if rules tightened since it was created.
      const storedNick = normalizeNick(window.localStorage.getItem(NICK_KEY) || "");
      if (clean.toLowerCase() !== storedNick.toLowerCase()
          && ref.current?.nickname?.toLowerCase() !== clean.toLowerCase()) {
        const check = validateNickname(name);
        if (!check.ok || BOTS.some((b) => b.nickname.toLowerCase() === clean.toLowerCase())) { toast.error(t2(getLang() || "en", "nickInvalid")); return null; }
      }
      // A signed-in player's nickname is locked to their account — typing a
      // different name can never switch identity or impersonate another.
      if (ref.current?.user_id && ref.current.nickname.toLowerCase() !== clean.toLowerCase()) {
        toast.error(t2(getLang() || "en", "nickLocked"));
        return null;
      }
      const existing = await findProfile(clean);
      if (existing?.user_id && existing.user_id !== user?.id) {
        toast.error(t2(getLang() || "en", "nickRegistered"));
        return null;
      }
      if (!existing?.user_id) {
        // Server binding: a guest cannot play under a registered player's
        // nickname (leaderboard / challenge impersonation). null = RPC not
        // installed yet / offline, then the unique index still protects
        // the name at registration time.
        const taken = await nicknameTaken(clean);
        if (taken === true) {
          toast.error(t2(getLang() || "en", "nickBelongsRegistered"));
          return null;
        }
      }
      window.localStorage.setItem(NICK_KEY, clean);
      const params = new URLSearchParams(window.location.search);
      const hashParams = new URLSearchParams((window.location.hash.split("?")[1] || ""));
      const refBy = normalizeNick(params.get("ref") || hashParams.get("ref") || "");
      // Invite anti-farm: not self, not a nickname ever used on this device
      // (self-invite via alt), and only one invite bonus per device, ever.
      const deviceNicks = deviceNicknames().map((n) => n.toLowerCase());
      let validRef = refBy && refBy.toLowerCase() !== clean.toLowerCase()
        && !deviceNicks.includes(refBy.toLowerCase()) ? refBy : "";
      if (validRef && referralBonusClaimedOnDevice()) validRef = "";
      if (validRef) {
        // Inviter must be a real registered player (when the server can
        // tell us) — invented / alt guest names earn nothing.
        const inviterRegistered = await nicknameTaken(validRef);
        if (inviterRegistered === false) validRef = "";
      }
      rememberDeviceNickname(clean);
      const p = await load(clean, validRef);
      if (p && validRef && (!existing || !p.ref_by) && !p.ref_bonus_claimed) {
        markReferralBonusClaimedOnDevice(validRef);
        await patch({ ref_by: validRef, ref_bonus_claimed: true, coins: (p.coins || 0) + 250 });
        // The inviter is credited server-side when this player registers
        // (claim_referral: once per account + device, capped). Crediting a
        // local inviter profile here only ever fired on the SAME device,
        // which is exactly the alt-farming path, so it is removed.
        toast(t2(getLang() || "en", "inviteBonus"));
      }
      return p;
    },
    [load, patch, user],
  );

  // v60 nickname-first FREE registration: one tap, no email/card.
  // Marks the local profile registered (unlocks discount/tournaments UI);
  // email can be added later for cross-device restore. Existing cloud
  // accounts untouched.
  const registerWithNickname = useCallback(async (name) => {
    const clean = normalizeNick(name || ref.current?.nickname || "");
    let p = ref.current;
    if (!p || (clean && p.nickname.toLowerCase() !== clean.toLowerCase())) {
      p = await startProfile(clean);
      if (!p) return null;
    }
    if (!p.registered) p = await patch({ registered: true });
    return p;
  }, [startProfile, patch]);

  // Server referral claim + credited-invite count, once per signed-in user.
  // Runs after the cloud profile exists so the RPC can bind inviter/invitee.
  const referralSyncedFor = useRef("");
  const syncReferral = useCallback(async (userId) => {
    if (!userId || referralSyncedFor.current === userId) return;
    referralSyncedFor.current = userId;
    try {
      const cur = ref.current;
      if (cur?.ref_by && !cur.referral_claimed
          && cur.ref_by.toLowerCase() !== (cur.nickname || "").toLowerCase()) {
        const status = await claimReferral(cur.ref_by);
        if (status && status !== "daily_cap" && status !== "auth_required") {
          const patchObj = { referral_claimed: true };
          // Invitee bonus if it was never granted as a guest. The RPC has
          // already enforced once-per-account + once-per-device, so this
          // cannot be farmed with alts on the same device.
          if (status === "ok" && !ref.current?.ref_bonus_claimed) {
            patchObj.ref_bonus_claimed = true;
            patchObj.coins = (ref.current?.coins || 0) + 250;
            markReferralBonusClaimedOnDevice(cur.ref_by);
            toast(t2(getLang() || "en", "inviteBonus"));
          }
          await patch(patchObj);
        }
      }
      const count = await myReferralCount();
      if (count != null && count > (ref.current?.invites_count || 0)) {
        await patch({ invites_count: Math.min(10, count) });
      }
    } catch (e) { console.error("referral sync failed", e); }
  }, [patch]);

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
          const sameLocal = local && local.nickname.toLowerCase() === String(cloud.nickname).toLowerCase();
          if (sameLocal) {
            for (const f of ["coins","gems","best_level","best_score","games_played","trophies","invites_count","nickname_changes"]) merged[f]=Math.min(f==="invites_count"?10:Infinity,Math.max(Number(merged[f]||0),Number(local[f]||0)));
          }
          const discountTimes = [merged.shop_discount_until, sameLocal ? local.shop_discount_until : null]
            .map((v) => Date.parse(v || "")).filter(Number.isFinite);
          const discountUntil = discountTimes.length
            ? new Date(Math.max(...discountTimes)).toISOString()
            : new Date(Date.now() + DISCOUNT_MS).toISOString();
          const restored = { ...merged, shop_discount_until: discountUntil, nickname: cloud.nickname, email: user.email || cloud.email, user_id: user.id, registered: true, marketing_opt_in: Boolean(cloud.marketing_opt_in) };
          const p = await restoreProfileSnapshot(restored);
          if (!p) { cloudCheckedFor.current=""; setTimeout(()=>setCloudTick(t=>t+1),3000); return; }
          window.localStorage.setItem(NICK_KEY, p.nickname); ref.current = p; setProfile(p);
          if (p.gift_notice) {
            toast.success(p.gift_notice, { duration: 8000 });
            p.gift_notice = "";
            ref.current = p; setProfile({ ...p });
          }
          clearPendingRegistration();
          cloudLoadedFor.current = user.id;
          upsertCloudProfile(user, p).catch(()=>{});
          syncReferral(user.id);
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
      let next = await patch(patchObj);
      if (next) {
        try { await upsertCloudProfile(user, next); cloudLoadedFor.current = user.id; }
        catch(e){
          if (isNicknameConflict(e)) {
            // Another registered player owns this nickname (unique index).
            // Keep all progress, claim a suffixed nickname instead of
            // impersonating them or losing the account.
            const base = next.nickname.slice(0, 11);
            for (let attempt = 0; attempt < 5 && cloudLoadedFor.current !== user.id; attempt++) {
              const renamed = { ...next, nickname: `${base}-${Math.floor(100 + Math.random() * 900)}` };
              try {
                await upsertCloudProfile(user, renamed);
                const p = await restoreProfileSnapshot(renamed);
                if (p) { window.localStorage.setItem(NICK_KEY, p.nickname); ref.current = p; setProfile(p); next = p; }
                cloudLoadedFor.current = user.id;
                toast.error(t2(getLang() || "en", "nickTakenNow", { name: renamed.nickname }));
              } catch (e2) { if (!isNicknameConflict(e2)) break; }
            }
            if (cloudLoadedFor.current !== user.id) { cloudCheckedFor.current=""; setTimeout(()=>setCloudTick(t=>t+1),3000); return; }
          } else { console.error("cloud save failed",e); cloudCheckedFor.current=""; setTimeout(()=>setCloudTick(t=>t+1),3000); return; }
        }
        syncReferral(user.id);
        if (pending && pending.mode !== "login") { sendRegistrationEmail({ nickname: next.nickname, email: user.email || next.email, optIn }).catch(() => {}); toast.success(t(getLang()||"en","wg_youreIn")); }
      }
      clearPendingRegistration();
    })();
  }, [user, ready, profile?.nickname, patch, load, cloudTick, syncReferral]);

  // Debounced cloud sync: every progress change is saved to the account,
  // localStorage stays as the on-device cache.
  useEffect(() => {
    if (!user || !profile || profile.user_id !== user.id) return;
    if (cloudLoadedFor.current !== user.id) return;
    const save = () => { const latest = ref.current; if (latest?.user_id === user.id) upsertCloudProfile(user, latest).catch((e) => console.error("cloud sync failed", e)); };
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
      coins = Math.min(1000000, Math.max(0, Math.floor(Number(coins) || 0)));
      gems = Math.min(100000, Math.max(0, Math.floor(Number(gems) || 0)));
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

  const ITEM_FIELDS = ["skip_tokens", "extra_lives", "plus5s", "shields", "hints", "streak_freezes"];
  const consumeItem = useCallback(
    async (field, qty = 1) => {
      const cur = ref.current; qty = Math.max(1, Math.floor(Number(qty) || 1));
      if (!cur || !ITEM_FIELDS.includes(field) || (cur[field] || 0) < qty) return false;
      await patch({ [field]: (cur[field] || 0) - qty });
      return true;
    },
    [patch],
  );

  const addItem = useCallback(
    (field, qty = 1) => {
      const cur = ref.current;
      if (!cur || !ITEM_FIELDS.includes(field)) return;
      qty = Math.min(9999, Math.max(0, Math.floor(Number(qty) || 0)));
      return patch({ [field]: (cur[field] || 0) + qty });
    },
    [patch],
  );

  /** Spend one copy of every equipped battle card for the run that is
   *  starting: each copy is a single use. Reads the LATEST profile from
   *  ref (a second call spends the next copies, never the same ones),
   *  decrements the inventory, and unequips any card spent to zero.
   *  Goes through patch(), so the UI state, the localStorage copy and
   *  the debounced cloud sync (plus its pagehide flush) all carry the
   *  spent inventory — a consumed card cannot resurrect on reload or
   *  on another device. Returns { consumed, profile }. */
  const consumeEquippedCardsForRun = useCallback(async () => {
    const cur = ref.current;
    if (!cur) return { consumed: [], profile: null };
    const result = consumeEquippedCards(cur);
    if (!result.consumed.length) return { consumed: [], profile: cur };
    const next = await patch({ cards: result.cards, equipped_cards: result.equipped_cards });
    return { consumed: result.consumed, profile: next };
  }, [patch]);

  const buyItem = useCallback(
    async (rawItem) => {
      const cur = ref.current;
      if (!cur) return { ok: false, reason: "no-profile" };
      // Never trust a price/kind handed in by the UI: re-resolve canonically.
      const item = SHOP_INDEX[rawItem?.id] || MAX_HEART_UPGRADES.find((u) => u.id === rawItem?.id);
      if (!item) return { ok: false, reason: "unknown" };
      if (item.tournamentOnly) return { ok: false, reason: "tournament" };
      if (item.bossOnly) return { ok: false, reason: "boss" };
      if (item.chestOnly) return { ok: false, reason: "chest" };
      if (item.eventOnly) return { ok: false, reason: "event" };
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
    (rawItem) => {
      const cur = ref.current;
      if (!cur) return null;
      // Canonicalize like buyItem and require ownership (or starter):
      // never equip a cosmetic the player does not own.
      const item = SHOP_INDEX[rawItem?.id];
      if (!item) return null;
      const owned = item.starter
        || (item.kind === "skin" && (cur.owned_skins || []).includes(item.id))
        || (item.kind === "frame" && (cur.owned_frames || []).includes(item.id))
        || (item.kind === "effect" && (cur.owned_effects || []).includes(item.id));
      if (!owned) return null;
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
      const item = SHOP_INDEX[id];
      if (!item || !["skin", "frame", "effect"].includes(item.kind)) return { ok: false };
      const field = item.kind === "frame" ? "owned_frames" : item.kind === "effect" ? "owned_effects" : "owned_skins";
      if ((cur[field] || []).includes(item.id)) {
        await addCurrency({ coins: 150 });
        return { ok: true, converted: true };
      }
      await patch({ [field]: [...(cur[field] || []), item.id] });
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
    // Last claim in the future (clock moved backwards): refuse, so the
    // daily reward cannot be re-claimed by toggling the device date.
    if (cur.last_daily_claim && gap < 0) return { ok: false, reason: "claimed" };
    const freezes = cur.streak_freezes || 0;
    const hadStreak = (cur.daily_streak || 0) > 0;
    let streak = 1;
    let usedFreeze = false;
    let freezesUsed = 0;

    if (gap === 1) streak = (cur.daily_streak || 0) + 1;
    else if (gap > 1 && hadStreak && freezes >= gap - 1) {
      // One freeze per missed day: a player holding 3 freezes who missed
      // 3 days keeps the streak (previously only exactly 1 missed day
      // was saved and the extra freezes were wasted).
      streak = (cur.daily_streak || 0) + 1;
      usedFreeze = true;
      freezesUsed = gap - 1;
    }

    const day = ((streak - 1) % 7) + 1;
    const reward = DAILY_REWARDS[day - 1];
    const milestone = streakMilestone(streak);
    // Streak died (away too long / not enough freezes): welcome-back
    // payout instead of a bare reset — same number the card promised.
    const comeback = usedFreeze ? 0 : comebackBonus(gap, cur.daily_streak || 0);
    const coins = (reward.coins || 0) + (milestone?.coins || 0) + comeback;
    const gems = (reward.gems || 0) + (milestone?.gems || 0);
    const patchObj = {
      last_daily_claim: today,
      daily_streak: streak,
      best_streak_days: Math.max(cur.best_streak_days || 0, streak),
      coins: (cur.coins || 0) + coins,
    };
    if (gems) {
      patchObj.gems = (cur.gems || 0) + gems;
      patchObj.gems_earned_total = (cur.gems_earned_total || 0) + gems;
    }
    if (reward.freeze) patchObj.streak_freezes = freezes + reward.freeze;
    if (usedFreeze) patchObj.streak_freezes = Math.max(0, (patchObj.streak_freezes ?? freezes) - freezesUsed);
    const merged = await patch(patchObj);
    const beforeAch = (merged?.achievements || []).length;
    const synced = await syncAchievementsNow(merged);
    const unlocked = (synced?.achievements || []).slice(beforeAch);
    // A claimed daily reward is proven engagement: the PWA install card
    // may show from now on (PwaPrompt gates on this flag / profile).
    try { window.localStorage.setItem("imp10_pwa_eligible", "1"); } catch { /* ignore */ }
    return {
      ok: true, reward, day, usedFreeze, streak, milestone, comeback,
      coins, gems, unlocked, tomorrow: DAILY_REWARDS[day % 7],
    };
  }, [patch, syncAchievementsNow]);

  const claimMission = useCallback(
    async (rawMission) => {
      const cur = ref.current;
      if (!cur) return { ok: false };
      const mission = MISSIONS.find((m) => m.id === rawMission?.id);
      if (!mission) return { ok: false, reason: "unknown" };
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
      const merged = await patch(patchObj);
      await syncAchievementsNow(merged);
      return { ok: true };
    },
    [patch, syncAchievementsNow],
  );

  const recordRun = useCallback(
    async (run) => {
      const cur = ref.current;
      if (!cur) return null;
      // Quitting grants nothing: no coins/gems/bonus/daily/quests/achievements,
      // no games-played or levels-passed credit to farm missions with.
      if (run.quit) return { coins: 0, gems: 0, unlocked: [] };
      const beforeProfile = cur;
      run = { ...run,
        level: Math.min(10, Math.max(0, Math.floor(Number(run.level) || 0))),
        score: Math.min(20000, Math.max(0, Math.floor(Number(run.score) || 0))),
        levelsPassed: Math.min(10, Math.max(0, Math.floor(Number(run.levelsPassed) || 0))),
        coinsEarned: Math.min(10000, Math.max(0, Math.floor(Number(run.coinsEarned) || 0))),
        bestStreak: Math.min(10, Math.max(0, Math.floor(Number(run.bestStreak) || 0))),
      };
      const map = Math.min(10, Math.max(1, Math.floor(Number(run.map) || 1)));
      const ev = activeEvent();
      // Revive after the end screen: the first finish already paid the run
      // bonus / bot bonus / daily bonus, so the resumed segment only earns
      // its own level coins (no double-dip).
      const alreadyRewarded = Boolean(run.alreadyRewarded);
      // Bot bonus pays at most BOT_BONUS_DAILY_CAP times per day, so
      // farming the weakest bot cannot mint unbounded coins. The win
      // still counts (bots_beaten) after the cap; only the coins stop.
      const botBonusToday = cur.bot_bonus_date === todayKey() ? cur.bot_bonus_today || 0 : 0;
      const botBonus = !alreadyRewarded && run.botBeaten && botBonusToday < BOT_BONUS_DAILY_CAP
        ? BOT_BONUS : 0;
      const coinsGained = Math.round(((run.coinsEarned || 0)
        + (alreadyRewarded ? 0 : RUN_BONUS(run.level || 0, map))) * (ev?.coinMult || 1))
        + botBonus;
      let gemsGained = 0;
      const xpGained = (alreadyRewarded ? 0 : 10) + (run.levelsPassed || 0) * 10
        + (run.won ? 50 : 0) + (run.mode === "daily" && !alreadyRewarded ? 20 : 0);
      const trophyRes = alreadyRewarded ? { trophies: cur.trophies || 0, delta: 0, rankUp: false }
        : applyTrophies(cur.trophies || 0, trophyDelta({ levelsPassed: run.levelsPassed, won: run.won, map, botBeaten: run.botBeaten }));
      const patchObj = {
        trophies: trophyRes.trophies,
        xp: (cur.xp || 0) + xpGained,
        games_played: (cur.games_played || 0) + (alreadyRewarded ? 0 : 1),
        levels_passed_total: (cur.levels_passed_total || 0) + (run.levelsPassed || 0),
        coins: (cur.coins || 0) + coinsGained,
      };
      if ((run.level || 0) > (cur.best_level || 0)) {
        patchObj.best_level = run.level;
        if (run.level >= 5 && (cur.best_level || 0) < 5) gemsGained += 2;
      }
      if ((run.score || 0) > (cur.best_score || 0)) patchObj.best_score = run.score;
      if (run.won) {
        // Boss gems: 4 for the first-ever boss win, 1 per repeat win
        // (map-unlock gems below are separate, once per map).
        gemsGained += (cur.bosses_beaten || 0) === 0 ? BOSS_GEMS_FIRST : BOSS_GEMS_REPEAT;
        patchObj.bosses_beaten = (cur.bosses_beaten || 0) + 1;
        if (!(cur.owned_frames || []).includes("frame_crown")) {
          patchObj.owned_frames = [...(cur.owned_frames || []), "frame_crown"];
          patchObj.equipped_frame = "frame_crown";
        }
      }
      // v49 Saturday Party win prize: real Level-10 win during the
      // live hour, any map (higher map pays more), once per profile.
      // Admin runs arrive as quit=true and already returned above;
      // test mode never reaches here (real clock check inside).
      let eventPrize = null;
      if (canClaimEventWin(cur, run)) {
        eventPrize = eventWinPrize(map);
        const cardGrant = addCardCopies(cur.cards, eventPrize.cards);
        patchObj.event_claimed = [...(cur.event_claimed || []), EVENT_WIN_KEY];
        patchObj.cards = cardGrant.cards;
        patchObj.coins = (patchObj.coins || cur.coins || 0) + eventPrize.coins + cardGrant.refund;
        gemsGained += eventPrize.gems;
        if (!(cur.owned_skins || []).includes(eventPrize.skin)) {
          patchObj.owned_skins = [...(cur.owned_skins || []), eventPrize.skin];
        }
        patchObj.equipped_skin = eventPrize.skin;
        if (!(cur.owned_frames || []).includes(eventPrize.frame)) {
          patchObj.owned_frames = [...(patchObj.owned_frames || cur.owned_frames || []), eventPrize.frame];
        }
        patchObj.equipped_frame = eventPrize.frame;
        toast.success(tEvent(getLang() || "en", "winToast", {
          coins: eventPrize.coins.toLocaleString("en-US"),
          gems: eventPrize.gems,
        }), { duration: 9000 });
      }
      if (run.botBeaten && !alreadyRewarded) patchObj.bots_beaten = (cur.bots_beaten || 0) + 1;
      if (botBonus > 0) {
        patchObj.bot_bonus_date = todayKey();
        patchObj.bot_bonus_today = botBonusToday + 1;
      }
      patchObj.map_progress = { ...(cur.map_progress || {}), [map]: Math.max((cur.map_progress || {})[map] || 0, run.won ? 10 : run.level || 0) };
      patchObj.current_map = map;
      if (run.won && map < 10 && (cur.unlocked_map || 1) < map + 1) {
        patchObj.unlocked_map = map + 1;
        patchObj.current_map = map + 1;
        gemsGained += 3;
        toast.success(t2(getLang() || "en", "mapUnlocked", { n: map + 1 }), { description: t2(getLang() || "en", "mapUnlockedDesc") });
      }
      if (gemsGained) {
        patchObj.gems = (cur.gems || 0) + gemsGained;
        patchObj.gems_earned_total = (cur.gems_earned_total || 0) + gemsGained;
      }

      let dailyBonus = 0;
      if (run.mode === "daily") {
        // Today's best must also reflect a revived segment's final score
        // (alreadyRewarded) — only the +100 bonus and run count are gated.
        if (!alreadyRewarded) patchObj.daily_runs_total = (cur.daily_runs_total || 0) + 1;
        const prevBest = cur.daily_best_date === todayKey() ? cur.daily_best_score || 0 : 0;
        if ((run.score || 0) >= prevBest) {
          patchObj.daily_best_date = todayKey();
          patchObj.daily_best_score = run.score || 0;
          patchObj.daily_best_level = run.level || 0;
          patchObj.daily_best_won = Boolean(run.won);
        }
        if (!alreadyRewarded && cur.daily_run_date !== todayKey()) {
          patchObj.daily_run_date = todayKey();
          dailyBonus = 100;
          patchObj.coins = (patchObj.coins || cur.coins || 0) + dailyBonus;
          toast.success(t2(getLang() || "en", "dailyBonus"));
        }
      }
      const dq = cur.daily_quests?.date === todayKey() ? cur.daily_quests
        : { date: todayKey(), runs: 0, levels: 0, bestScore: 0, bestLevel: 0, claimed: [] };
      patchObj.daily_quests = {
        ...dq, runs: dq.runs + (alreadyRewarded ? 0 : 1), levels: dq.levels + (run.levelsPassed || 0),
        bestScore: Math.max(dq.bestScore, run.score || 0), bestLevel: Math.max(dq.bestLevel, run.level || 0),
      };
      let merged = await patch(patchObj);
      const beforeAch = (merged?.achievements || []).length;
      merged = await syncAchievementsNow(merged);
      let newAch = (merged?.achievements || []).slice(beforeAch);

      // Playing protects the streak (v40): the first finished run of the
      // day auto-claims the daily reward with the exact claimDaily math,
      // so bookmarking straight into /play (or only playing the Daily
      // Challenge) can never lose the streak by accident. claimDaily
      // no-ops when today is already claimed; the home card stays for
      // players who visit home first.
      let dailyClaim = null;
      const claimRes = await claimDaily();
      if (claimRes?.ok) {
        dailyClaim = claimRes;
        newAch = [...newAch, ...(claimRes.unlocked || [])];
        const { h, m } = resetCountdown();
        toast.success(t4(getLang() || "en", "streak_claimedTomorrow", {
          n: claimRes.streak, coins: claimRes.coins,
          tomorrow: claimRes.tomorrow?.coins || 0, h, m,
        }));
      }
      // Claim strip: newly-claimable quest/mission/pass tier from this
      // run (diffed before/after, auto-claim included), else the single
      // nearest incomplete goal. Display + canonical claim fns only.
      const claimStrip = retentionStrip(beforeProfile, ref.current, todayKey());

      // Tournaments are for registered players only. A revived run already
      // submitted its first score; never submit twice.
      if (cur.user_id && !alreadyRewarded) {
        try {
          await submitTournament(cur.nickname, isoWeekKey(new Date()), run.score || 0, run.level || 0);
        } catch (e) {
          console.error("tournament submit failed", e);
        }
      }

      try {
        if (!alreadyRewarded) await saveRun({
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

      return { coins: coinsGained + dailyBonus + (eventPrize?.coins || 0), gems: gemsGained, xp: xpGained, trophies: trophyRes.delta, rankUp: trophyRes.rankUp, rank: rankFor(trophyRes.trophies), unlocked: newAch, botBonus, dailyClaim, claimStrip, eventPrize };
    },
    [patch, syncAchievementsNow, claimDaily],
  );

  /** v49 Saturday Party entry gift: once per profile, real live hour
   *  only (admin test mode pays nothing — see saturdayEvent.js). */
  const claimEventEntry = useCallback(async () => {
    const cur = ref.current;
    if (!canClaimEventEntry(cur)) return { ok: false };
    await patch({
      event_claimed: [...(cur.event_claimed || []), EVENT_ENTRY_KEY],
      coins: (cur.coins || 0) + EVENT_ENTRY.coins,
      gems: (cur.gems || 0) + EVENT_ENTRY.gems,
      gems_earned_total: (cur.gems_earned_total || 0) + EVENT_ENTRY.gems,
    });
    return { ok: true, ...EVENT_ENTRY };
  }, [patch]);

  /** v49 falling gift tap: small coins, capped per player per event. */
  const claimEventGift = useCallback(async () => {
    const cur = ref.current;
    if (!canClaimEventGift(cur)) return { ok: false };
    await patch({
      event_gift_count: (cur.event_gift_count || 0) + 1,
      coins: (cur.coins || 0) + EVENT_GIFT_COINS,
    });
    return { ok: true, coins: EVENT_GIFT_COINS };
  }, [patch]);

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
    const merged = await patch(patchObj);
    await syncAchievementsNow(merged);
    return { ok: true, prize, idx };
  }, [patch, syncAchievementsNow]);

  const claimInviteTier = useCallback(async (tier) => {
    const cur = ref.current; if (!cur) return { ok: false };
    tier = Math.floor(Number(tier) || 0);
    if (tier < 1 || tier > INVITE_TIERS.length) return { ok: false };
    if (Math.min(10, cur.invites_count || 0) < tier || (cur.invite_claimed || []).includes(tier)) return { ok: false };
    const reward = INVITE_TIERS[tier - 1];
    await patch({ invite_claimed: [...(cur.invite_claimed || []), tier], coins: (cur.coins || 0) + reward });
    return { ok: true, reward };
  }, [patch]);

  const claimSocialGift = useCallback(async () => {
    const cur = ref.current;
    if (!cur || cur.social_gift_claimed) return { ok: false, reason: "claimed" };
    try { if (window.localStorage.getItem("imp10_social_gift_claimed") === "1") return { ok: false, reason: "claimed" }; } catch { void 0; }
    try { window.localStorage.setItem("imp10_social_gift_claimed", "1"); } catch { void 0; }
    await patch({ social_gift_claimed: true, coins: (cur.coins || 0) + 5000 });
    return { ok: true, coins: 5000 };
  }, [patch]);

  // 24h campaign mystery gift: registered players only, once per
  // account+device, only inside the campaign window.
  const claimMysteryGift = useCallback(async () => {
    const cur = ref.current;
    if (!cur || cur.mystery_gift_claimed) return { ok: false, reason: "claimed" };
    if (Date.now() > Date.parse("2026-12-29T09:00:00+02:00")) return { ok: false, reason: "ended" };
    try { if (window.localStorage.getItem("imp10_mystery_gift_claimed") === "1") return { ok: false, reason: "claimed" }; } catch { void 0; }
    try { window.localStorage.setItem("imp10_mystery_gift_claimed", "1"); } catch { void 0; }
    const coins = 3000 + 500 * Math.floor(Math.random() * 15); // 3,000-10,000
    const gems = 10 + Math.floor(Math.random() * 21); // 10-30
    await patch({ mystery_gift_claimed: true, coins: (cur.coins || 0) + coins, gems: (cur.gems || 0) + gems });
    return { ok: true, coins, gems };
  }, [patch]);

  const claimAdCoins = useCallback(async () => {
    const cur = ref.current; if (!cur) return { ok: false };
    const today = todayKey();
    const used = cur.ad_coins_date === today ? cur.ad_coins_today || 0 : 0;
    if (used >= AD_COIN_DAILY_CAP) return { ok: false, reason: "cap" };
    await patch({ ad_coins_today: used + 1, ad_coins_date: today, coins: (cur.coins || 0) + AD_COIN_REWARD });
    return { ok: true, reward: AD_COIN_REWARD, remaining: AD_COIN_DAILY_CAP - used - 1 };
  }, [patch]);

  const claimPassTier = useCallback(async (tierNum) => {
    const cur = ref.current;
    if (!cur) return { ok: false };
    const tier = PASS_TIERS.find((t) => t.tier === Math.floor(Number(tierNum) || 0));
    if (!tier) return { ok: false, reason: "unknown" };
    if ((cur.pass_claimed || []).includes(tier.tier)) return { ok: false, reason: "claimed" };
    if ((cur.xp || 0) < tier.xp) return { ok: false, reason: "progress" };
    const patchObj = {
      pass_claimed: [...(cur.pass_claimed || []), tier.tier],
      coins: (cur.coins || 0) + (tier.coins || 0),
    };
    if (tier.gems) {
      patchObj.gems = (cur.gems || 0) + tier.gems;
      patchObj.gems_earned_total = (cur.gems_earned_total || 0) + tier.gems;
    }
    if (tier.item) patchObj[tier.item] = (cur[tier.item] || 0) + 1;
    const merged = await patch(patchObj);
    await syncAchievementsNow(merged);
    return { ok: true, tier };
  }, [patch, syncAchievementsNow]);

  const claimDailyQuest = useCallback(async (rawQuest) => {
    const cur = ref.current; if (!cur) return { ok: false };
    const quest = dailyQuests(todayKey()).find((q) => q.id === rawQuest?.id);
    if (!quest) return { ok: false, reason: "unknown" };
    const dq = cur.daily_quests;
    if (!dq || dq.date !== todayKey() || (dq.claimed || []).includes(quest.id)) return { ok: false };
    if ((dq[quest.metric] || 0) < quest.target) return { ok: false, reason: "progress" };
    const merged = await patch({
      daily_quests: { ...dq, claimed: [...(dq.claimed || []), quest.id] },
      coins: (cur.coins || 0) + (quest.coins || 0),
      gems: (cur.gems || 0) + (quest.gems || 0),
      gems_earned_total: (cur.gems_earned_total || 0) + (quest.gems || 0),
    });
    await syncAchievementsNow(merged);
    return { ok: true };
  }, [patch, syncAchievementsNow]);

  const setCurrentMap = useCallback((m) => {
    const cur = ref.current; if (!cur) return;
    const map = Math.min(cur.unlocked_map || 1, Math.max(1, Math.floor(Number(m) || 1)));
    return patch({ current_map: map });
  }, [patch]);

  const resetProfile = useCallback(async () => {
    const cur = ref.current;
    if (!cur) return;
    const fresh = defaultProfile(cur.nickname, cur.ref_by || "");
    fresh.nickname_changes = cur.nickname_changes || 0;
    fresh.ref_bonus_claimed = Boolean(cur.ref_bonus_claimed);
    fresh.referral_claimed = Boolean(cur.referral_claimed);
    fresh.invites_count = Math.min(10, cur.invites_count || 0);
    fresh.invite_claimed = [...(cur.invite_claimed || [])];
    // Resetting progress is not withdrawing consent or preferences.
    fresh.marketing_opt_in = Boolean(cur.marketing_opt_in);
    fresh.mascot_on = cur.mascot_on !== false;
    fresh.animations_on = cur.animations_on !== false;
    fresh.sound_on = cur.sound_on !== false;
    fresh.large_text = cur.large_text === true;
    fresh.group_code = cur.group_code || "";
    if (cur.user_id) {
      fresh.user_id = cur.user_id;
      fresh.email = cur.email;
      fresh.registered = true;
      fresh.shop_discount_until = cur.shop_discount_until;
    }
    await patch(fresh);
  }, [patch]);

  const PREF_FIELDS = ["cards", "equipped_cards", "trophies", "tourney_claimed",
    "trophy_road_claimed", "group_code", "team_box_claimed",
    "mascot_on", "animations_on", "sound_on", "large_text"];
  const setPref = useCallback((key, value) => {
    if (!PREF_FIELDS.includes(key)) return null;
    return patch({ [key]: value });
  }, [patch]);

  // Atomic claims: read the LATEST profile from ref so two rapid claims
  // cannot overwrite each other's claimed-list (double-pay on reload).
  const claimTrophyRoad = useCallback(async (rawStep) => {
    const cur = ref.current;
    // Canonicalize like buyItem/claimMission: never pay caller-supplied
    // coin/gem amounts, only the real Trophy Road step.
    const step = TROPHY_ROAD.find((s) => s.at === rawStep?.at);
    if (!cur || !step || (cur.trophy_road_claimed || []).includes(step.at)) return { ok: false };
    if ((cur.trophies || 0) < step.at) return { ok: false };
    const coins = Math.max(0, Math.floor(Number(step.coins) || 0));
    const gems = Math.max(0, Math.floor(Number(step.gems) || 0));
    const merged = await patch({
      trophy_road_claimed: [...(cur.trophy_road_claimed || []), step.at],
      coins: (cur.coins || 0) + coins,
      gems: (cur.gems || 0) + gems,
      gems_earned_total: (cur.gems_earned_total || 0) + gems,
    });
    return { ok: true, merged };
  }, [patch]);

  const claimTournamentPrize = useCallback(async (key, prize) => {
    const cur = ref.current;
    if (!cur || !key || !prize || (cur.tourney_claimed || []).includes(key)) return { ok: false };
    const coins = Math.min(1000, Math.max(0, Math.floor(Number(prize.coins) || 0)));
    const gems = Math.min(25, Math.max(0, Math.floor(Number(prize.gems) || 0)));
    const trophies = Math.min(80, Math.max(0, Math.floor(Number(prize.trophies) || 0)));
    const merged = await patch({
      tourney_claimed: [...(cur.tourney_claimed || []), key],
      trophies: (cur.trophies || 0) + trophies,
      coins: (cur.coins || 0) + coins,
      gems: (cur.gems || 0) + gems,
      gems_earned_total: (cur.gems_earned_total || 0) + gems,
    });
    return { ok: true, merged };
  }, [patch]);

  /** Settings nickname change: first change free, then 5 gems each.
   *  Validates format/profanity/reserved names, checks uniqueness
   *  (local profiles on this device + the server nickname_taken RPC /
   *  unique index for registered names; guests are local + RPC), then
   *  persists cloud-first for registered players (a taken name or a
   *  failed cloud save deducts nothing) and locally for everyone.
   *  Returns { ok, nickname, cost } or { ok:false, reason, cost } with
   *  reason: no-profile | short | long | chars | profanity | reserved |
   *  same | taken | funds | locked | cloud. */
  const changeNickname = useCallback(async (rawName) => {
    const cur = ref.current;
    if (!cur) return { ok: false, reason: "no-profile", cost: 0 };
    const cost = nicknameChangeCost(cur);
    const check = validateNickname(rawName);
    if (!check.ok) return { ok: false, reason: check.reason, cost };
    const clean = check.nick;
    if (clean === cur.nickname) return { ok: false, reason: "same", cost };
    if (BOTS.some((b) => b.nickname.toLowerCase() === clean.toLowerCase())) {
      return { ok: false, reason: "reserved", cost };
    }
    if ((cur.gems || 0) < cost) return { ok: false, reason: "funds", cost };
    // Local uniqueness: another profile on this device owns the name.
    const localOwner = await findProfile(clean);
    if (localOwner && localOwner.id !== cur.id) return { ok: false, reason: "taken", cost };
    // Server uniqueness: a registered player owns the name. The RPC
    // excludes my own account; null = RPC unavailable/offline — for a
    // registered player the cloud upsert below (unique index) still
    // decides, and for a guest the local check above is the gate.
    const taken = await nicknameTaken(clean);
    if (taken === true) return { ok: false, reason: "taken", cost };
    const next = {
      ...normalizeProfile({
        ...cur,
        nickname: clean,
        gems: (cur.gems || 0) - cost,
        nickname_changes: (cur.nickname_changes || 0) + 1,
      }, clean),
      id: cur.id,
    };
    if (cur.user_id) {
      if (!user || user.id !== cur.user_id) return { ok: false, reason: "cloud", cost };
      try {
        await upsertCloudProfile(user, next);
      } catch (e) {
        if (isNicknameConflict(e)) return { ok: false, reason: "taken", cost };
        // Pre-v23.1 server trigger still locks nicknames: fail closed
        // with an honest reason, gems untouched.
        if (String(e?.message || "").includes("nickname is locked")) {
          return { ok: false, reason: "locked", cost };
        }
        console.error("nickname change cloud save failed", e);
        return { ok: false, reason: "cloud", cost };
      }
      // The cloud row already carries the new name: do not let the
      // restore effect re-run for it and risk reverting the rename.
      cloudCheckedFor.current = `${user.id}:${clean}`;
      cloudLoadedFor.current = user.id;
    }
    const renamed = await renameProfileRecord(cur.id, clean, next);
    if (!renamed) return { ok: false, reason: "taken", cost };
    try { window.localStorage.setItem(NICK_KEY, clean); } catch { /* ignore */ }
    rememberDeviceNickname(clean);
    renameLeaderboardRows(cur.nickname, clean);
    // Local social copies (group roster/owner, pending challenge) follow.
    try {
      const social = loadSocial();
      const patchSocial = {};
      if (social.group) {
        patchSocial.group = {
          ...social.group,
          owner: social.group.owner === cur.nickname ? clean : social.group.owner,
          members: (social.group.members || []).map((m) =>
            m.nickname === cur.nickname ? { ...m, nickname: clean } : m),
        };
      }
      if (social.pendingChallenge) {
        patchSocial.pendingChallenge = {
          ...social.pendingChallenge,
          from: social.pendingChallenge.from === cur.nickname ? clean : social.pendingChallenge.from,
          acceptor: social.pendingChallenge.acceptor === cur.nickname ? clean : social.pendingChallenge.acceptor,
        };
      }
      if (Object.keys(patchSocial).length) saveSocial(patchSocial);
    } catch { /* local social cache is best-effort */ }
    ref.current = renamed;
    setProfile(renamed);
    return { ok: true, nickname: clean, cost };
  }, [user]);

  /** Sign-out / switch-account, local half: flush the latest progress to
   *  the old account's cloud row, then wipe the local copy so the next
   *  guest (or a different account) starts clean and can never inherit or
   *  claim the previous player's coins/skins/streak. The cloud row stays
   *  untouched — logging back in restores it. Returns {ok:false,
   *  reason:"sync"} when the flush fails and force is not set, so the UI
   *  can warn before discarding unsynced local progress. The caller then
   *  runs AuthContext.logout() to end the Supabase session + flags. */
  const detachAccount = useCallback(async ({ force = false } = {}) => {
    const cur = ref.current;
    if (cur?.user_id && user?.id === cur.user_id && !force) {
      try { await upsertCloudProfile(user, cur); }
      catch (e) { console.error("pre-signout cloud save failed", e); return { ok: false, reason: "sync" }; }
    }
    if (cur) { try { await deleteProfileRecord(cur.id); } catch { /* local record already gone */ } }
    try {
      // Local caches naming the old player (tournament bracket, boards,
      // pending match) must not greet the next guest/account. Anti-farm
      // device keys and played-challenge history survive, as on deletion.
      let played = [];
      try {
        const social = JSON.parse(window.localStorage.getItem("imp10_social") || "{}");
        if (Array.isArray(social?.playedChallenges)) played = social.playedChallenges;
      } catch { /* ignore */ }
      ["imp10_tournaments", "imp10_db_tournament", "imp10_db_leaderboard",
       "imp10_db_hall_of_fame", "imp10_best", NICK_KEY,
      ].forEach((k) => window.localStorage.removeItem(k));
      window.localStorage.setItem("imp10_social", JSON.stringify({ playedChallenges: played }));
    } catch { /* ignore */ }
    // A later login (even the same account) must re-run cloud restore.
    cloudCheckedFor.current = "";
    cloudLoadedFor.current = "";
    referralSyncedFor.current = "";
    ref.current = null;
    setProfile(null);
    return { ok: true };
  }, [user]);

  /** Data deletion on request: cloud row first (abort if that fails so
   *  the UI never claims "deleted" while the account can still restore),
   *  then local traces. */
  const deleteProfile = useCallback(async () => {
    const cur = ref.current;
    if (!cur) return false;
    if (cur.user_id) {
      try {
        await deleteCloudSocialData(cur.user_id);
        await deleteCloudProfile(cur.user_id);
      } catch (e) {
        console.error("cloud delete failed", e);
        return false;
      }
    }
    try {
      await deleteProfileRecord(cur.id);
    } catch (e) {
      console.error("profile delete failed", e);
      return false;
    }
    await signOutCloud();
    // NOTE: imp10_device_id / imp10_device_nicks / imp10_ref_bonus_device /
    // played-challenge list intentionally survive deletion, so deleting a
    // profile cannot reset invite bonuses or replay challenges. Language
    // and cookie-consent preferences also stay (not personal progress).
    try {
      let played = [];
      try {
        const social = JSON.parse(window.localStorage.getItem("imp10_social") || "{}");
        if (Array.isArray(social?.playedChallenges)) played = social.playedChallenges;
      } catch { /* ignore */ }
      ["imp10_account", "imp10_marketing_opt_in", "imp10_registered_email",
       "imp10_pending_reg", "imp10_db_leaderboard", "imp10_db_tournament",
       "imp10_db_hall_of_fame", "imp10_tournaments", "imp10_best",
       "imp10_invite_popup", "imp10_streak_popup", "imp10_wheel_popup",
       "imp10_tour_done", "imp10_otp_last", "imp10_pwa_eligible", NICK_KEY,
      ].forEach((k) => window.localStorage.removeItem(k));
      window.localStorage.setItem("imp10_social", JSON.stringify({ playedChallenges: played }));
    } catch { /* ignore */ }
    ref.current = null;
    setProfile(null);
    return true;
  }, []);

  /** v43 owner admin grants (self only). The settings panel unlocks
   *  with the secret code first; this re-checks the owner nickname so
   *  no other profile can be granted through this path. Giving items
   *  to OTHER players needs a server RPC + admin role — not faked. */
  const adminGrant = useCallback(async (grant = {}) => {
    const cur = ref.current;
    if (!cur || !isAdminNick(cur.nickname)) return { ok: false };
    const amount = (v, cap) => Math.min(cap, Math.max(0, Math.floor(Number(v) || 0)));
    const patchObj = {};
    const coins = amount(grant.coins, 1000000);
    const gems = amount(grant.gems, 100000);
    if (coins) patchObj.coins = (cur.coins || 0) + coins;
    if (gems) {
      patchObj.gems = (cur.gems || 0) + gems;
      patchObj.gems_earned_total = (cur.gems_earned_total || 0) + gems;
    }
    if (grant.maxHearts) patchObj.max_hearts = Math.min(5, Math.max(3, Math.floor(Number(grant.maxHearts) || 3)));
    for (const field of ["extra_lives", "skip_tokens", "shields", "hints", "plus5s"]) {
      const n = amount(grant[field], 999);
      if (n) patchObj[field] = (cur[field] || 0) + n;
    }
    if (grant.allCards) {
      const cards = { ...(cur.cards || {}) };
      for (const card of CARDS) cards[card.id] = MAX_CARD_COPIES;
      patchObj.cards = cards;
    }
    if (grant.unlockAll) {
      patchObj.unlocked_map = 10;
      patchObj.map_progress = Object.fromEntries(
        Array.from({ length: 10 }, (_, i) => [i + 1, 10]),
      );
    }
    if (grant.currentMap) {
      patchObj.current_map = Math.min(
        patchObj.unlocked_map || cur.unlocked_map || 1,
        Math.max(1, Math.floor(Number(grant.currentMap) || 1)),
      );
    }
    if (!Object.keys(patchObj).length) return { ok: false };
    await patch(patchObj);
    return { ok: true };
  }, [patch]);

  const restoreAccount = useCallback(async (snapshot)=>{
    const p=await restoreProfileSnapshot(snapshot);
    if(p){ window.localStorage.setItem(NICK_KEY,p.nickname); ref.current=p; setProfile(p); }
    return p;
  },[]);
  const value = {
    profile, restoreAccount, adminGrant,
    ready,
    startProfile, registerWithNickname,
    changeNickname,
    detachAccount,
    deleteProfile,
    claimRewardedRevive,
    addCurrency,
    spend,
    addItem,
    consumeItem,
    consumeEquippedCardsForRun,
    buyItem,
    equip,
    grantCosmetic,
    claimDaily,
    claimMission,
    recordRun,
    resetProfile,
    setPref, claimTrophyRoad, claimTournamentPrize, claimEventEntry, claimEventGift, spinWheel, claimInviteTier, claimAdCoins, claimSocialGift, claimMysteryGift, setCurrentMap, claimDailyQuest, claimPassTier, syncAchievementsNow,
  };

  return <ProfileContext.Provider value={value}>{children}</ProfileContext.Provider>;
}

export function useProfile() {
  const ctx = useContext(ProfileContext);
  if (!ctx) throw new Error("useProfile must be used inside ProfileProvider");
  return ctx;
}