import { useEffect, useState } from "react";
import { motionOk } from "@/lib/a11y";
import { Link, createFileRoute, useNavigate } from "@tanstack/react-router";
import { Flame, Map as MapIcon } from "lucide-react";
import { toast } from "sonner";
import { RegisterPrompt } from "@/components/game/RegisterPrompt";
import { InstallPrompt } from "@/components/game/PwaPrompt";
import { WelcomeGate } from "@/components/game/WelcomeGate";
import { OnboardingTour, GuideButton } from "@/components/game/OnboardingTour";
import { HomePopups, WheelPopup, InvitePopup } from "@/components/game/Popups";
import { BattleCard } from "@/components/game/BattleCards";
import { RewardedHeartModal } from "@/components/game/RewardedHeartModal";
import { AD_COIN_DAILY_CAP, AD_COIN_REWARD } from "@/lib/rewardedAds";
import { DailyRewardCard } from "@/components/home/DailyRewardCard";
import { DailyChallengeCard } from "@/components/home/DailyChallengeCard";
import { t4 } from "@/lib/i18n4";
import { MissionsCard } from "@/components/home/MissionsCard";
import { RaffleBanner } from "@/components/home/RaffleBanner";
import { Campaign24 } from "@/components/home/Campaign24";
import { SocialGiftBanner, FollowUs } from "@/components/home/SocialChannels";
import { EventBanner } from "@/components/game/SaturdayEvent";
import { useProfile } from "@/lib/ProfileContext";
import { useAuth } from "@/lib/AuthContext";
import { NICK_KEY } from "@/lib/gameData";
import { resetCountdown, todayKey } from "@/lib/gameLogic";
import { safeLocalGet } from "@/lib/storage";
import { useBeginRun } from "@/lib/useBeginRun";
import { isRegistered } from "@/lib/discount";
import { guestGateBlocked } from "@/lib/guestGate";
import { isAdminUnlocked } from "@/lib/admin";
import { TROPHY_ROAD, fetchQueue, leagueFor, tournamentDefs } from "@/lib/tournaments";
import { DAILY_REWARDS, MISSIONS, activeEvent, dailyQuests, missionProgress, nextPassTier } from "@/lib/economy";
import { BOTS, botSnapshot } from "@/lib/bots";
import { t, useLang } from "@/lib/i18n";
import { t2 } from "@/lib/i18n2";
import { currentBeatTarget } from "@/lib/share";
import confetti from "canvas-confetti";
import { playTone } from "@/lib/sound";
import { IS_PORTAL } from "@/lib/portal";

export const Route = createFileRoute("/_app/")({
  head: () => ({
    meta: [
      { title: "TRAP TOWN 10 — Only 1% Beat Level 10" },
      {
        name: "description",
        content:
          "10 maps, 100 traps, battle cards and friend battles. Unlimited free play. Only 1% beat Level 10.",
      },
    ],
  }),
  component: HomePage,
});

const LINE_KEYS = ["home_line1", "home_line2", "home_line3", "home_line4"];

function HomePage() {
  const lang = useLang();
  const { profile, claimDaily, claimMission, claimAdCoins, claimDailyQuest } = useProfile();
  const { user } = useAuth();
  const [nick, setNick] = useState("");
  // Shared PLAY logic with the bottom-nav button (guest creation,
  // catch + toast + guest fallback live in useBeginRun).
  const { begin, beginDaily, ensureProfile, busy } = useBeginRun({ nick, setNick });
  const [today, setToday] = useState(null);
  const [now, setNow] = useState(() => Date.now());
  const [wheel, setWheel] = useState(false);
  const [invite, setInvite] = useState(false);
  const [ad, setAd] = useState(false);
  const [lineKey] = useState(() => LINE_KEYS[Math.floor(Math.random() * LINE_KEYS.length)]);
  const [queueCount, setQueueCount] = useState(0);
  useEffect(() => {
    if (IS_PORTAL || !profile?.nickname) return;
    fetchQueue(profile.nickname).then((q) => setQueueCount(q?.length || 0)).catch(() => {});
  }, [profile?.nickname]);
  const navigate = useNavigate();

  useEffect(() => {
    setNick(safeLocalGet(NICK_KEY));
    setToday({ key: todayKey() });
    // Keep the tomorrow/reset countdown (and the date itself) honest
    // while home stays open across midnight.
    const id = window.setInterval(() => {
      setNow(Date.now());
      setToday((prev) => (prev?.key === todayKey() ? prev : { key: todayKey() }));
    }, 30000);
    return () => window.clearInterval(id);
  }, []);

  const goPlay = (search) => navigate({ to: "/play", search });

  const openWheel = async () => {
    playTone("click", profile?.sound_on !== false);
    if (profile) return setWheel(true);
    // Guest: silently create the same guest profile PLAY would, so the
    // wheel prize has somewhere to land (before: spin failed as "recharging").
    if (await ensureProfile()) setWheel(true);
  };

  const claimFx = () => {
    playTone("coin", profile?.sound_on !== false);
    if (motionOk(profile)) {
      confetti({ particleCount: 70, spread: 75, origin: { y: 0.55 }, colors: ["#f59e0b", "#ec4899", "#38bdf8", "#22c55e", "#a855f7"] });
    }
  };
  const onClaimDaily = async () => {
    const res = await claimDaily();
    if (res?.ok) {
      claimFx();
      toast.success(t(lang, "home_dayClaimed").replace("{n}", res.day), {
        description: `+${res.reward.coins || 0} ${t(lang, "cur_coins")}${res.reward.gems ? ` · +${res.reward.gems} ${t(lang, "cur_gems")}` : ""}${res.reward.freeze ? ` · +${res.reward.freeze} 🧊` : ""}${res.usedFreeze ? ` · ${t(lang, "home_freezeUsed")}` : ""}`,
      });
      if (res.comeback > 0) {
        toast.success(t4(lang, "comeback_toast", { coins: res.comeback }));
      }
      if (res.milestone) {
        toast.success(t4(lang, "streak_milestone", {
          n: res.streak, coins: res.milestone.coins,
          gems: res.milestone.gems ? ` +${res.milestone.gems} 💎` : "",
        }));
      }
    }
  };

  const onClaimMission = async (mission) => {
    const res = await claimMission(mission);
    if (res?.ok) {
      claimFx();
      const mt = t(lang, "mission_" + mission.id);
      toast.success(t(lang, "home_missionComplete").replace("{name}", mt === "mission_" + mission.id ? mission.title : mt), { description: t(lang, "home_rewardAdded") });
    } else if (res?.reason === "progress") toast.error(t(lang, "home_notFinished"));
  };

  const registered = isRegistered(profile) || !!user;
  const equipped = profile?.equipped_cards || [];
  const ownedCount = Object.keys(profile?.cards || {}).length;
  const wheelReady = (() => {
    const last = Date.parse(profile?.wheel_last_at || "");
    return !!profile && (!Number.isFinite(last) || Date.now() - last >= 86400000);
  })();
  const adUsed = profile?.ad_coins_date === todayKey() ? profile.ad_coins_today || 0 : 0;
  const adLeft = Math.max(0, AD_COIN_DAILY_CAP - adUsed);
  // Badge on the Daily Challenge button = today's challenge not played yet
  // (not the daily reward claim, which has its own card below).
  const dailyReady = !!profile && profile.daily_run_date !== today?.key;
  // Next rival to beat: the weakest labeled bot rival still above the
  // player's best run — a concrete chase target on the home screen.
  const rival = (() => {
    if (!profile || !(profile.games_played > 0)) return null;
    const bestLevel = profile.best_level || 0;
    const bestScore = profile.best_score || 0;
    const above = BOTS.map((b) => botSnapshot(b))
      .filter((b) => b.level > bestLevel || (b.level === bestLevel && b.score > bestScore))
      .sort((a, b) => a.level - b.level || a.score - b.score);
    return above[0] || "top";
  })();

  // Anything waiting to be claimed inside the collapsed rewards section?
  // The header badge keeps it visible without unfolding the whole home.
  const claimable = !profile || !today ? 0 : [
    profile.last_daily_claim !== today.key,
    dailyReady,
    Array.from({ length: 30 }, (_, i) => i + 1).some(
      (tier) => (profile.xp || 0) >= tier * 100 && !(profile.pass_claimed || []).includes(tier)),
    ...dailyQuests(today.key).map((q) => {
      const dq = profile.daily_quests?.date === today.key ? profile.daily_quests : null;
      return (dq?.[q.metric] || 0) >= q.target && !(dq?.claimed || []).includes(q.id);
    }),
    ...MISSIONS.map((m) => missionProgress(profile, m) >= m.target
      && !(profile.missions_claimed || []).includes(m.id)),
  ].filter(Boolean).length;
  // Returning player's daily reward belongs on the first screen, one
  // tap to claim — not buried in the collapsed rewards section.
  const dailyClaimable = !!profile && !!today
    && (profile.games_played || 0) >= 1
    && profile.last_daily_claim !== today.key;
  const tourneys = tournamentDefs();
  // min-h (not fixed h): long labels (ru ЕЖЕДНЕВНЫЙ ВЫЗОВ, tr GÜNLÜK
  // MEYDAN OKUMA) wrap to two lines and spilled out of fixed heights.
  const chipCls = "btn-3d relative min-h-14 min-w-0 flex-col !gap-0 px-1 py-1.5 text-sm leading-tight";

  return (
    <div>
      <WelcomeGate force={guestGateBlocked(profile, registered) && !isAdminUnlocked(profile?.nickname)} />
      <OnboardingTour />
      <HomePopups />

      {/* BRAWL-STYLE LOBBY (original): trophies top, character center,
          side buttons, Trap Pass bottom-left, big PLAY bottom-right */}
      {(() => {
        const trophies = profile?.trophies || 0;
        const league = leagueFor(trophies);
        const xp = profile?.xp || 0;
        const tier = Math.min(30, Math.floor(xp / 100));
        const sideBtn = "flex w-[62px] flex-col items-center gap-0.5 rounded-2xl border-[3px] border-black/60 px-1 py-1.5 text-[11px] font-black leading-tight text-white shadow-[0_4px_0_rgba(0,0,0,.55)] active:translate-y-0.5";
        return (
        <section dir="ltr" className="relative -mx-4 overflow-hidden border-y-[3px] border-black/50 px-3 pb-3 pt-2 sm:mx-0 sm:rounded-[28px] sm:border-[3px]"
          style={{ background: "linear-gradient(180deg,#7dd3fc 0%,#38bdf8 34%,#818cf8 68%,#312e81 100%)" }}
          aria-label="TRAP TOWN 10">
          {/* snowy rooftops backdrop */}
          <div aria-hidden="true" className="pointer-events-none absolute inset-x-0 bottom-16 flex items-end justify-center gap-1 opacity-70">
            {["🏠","🏡","🏠","🏡","🏠"].map((h,i)=>(<span key={i} className="text-6xl drop-shadow">{h}</span>))}
          </div>
          <div aria-hidden="true" className="pointer-events-none absolute inset-x-0 bottom-0 h-24 bg-gradient-to-t from-indigo-950/80 to-transparent" />
          {/* top trophies bar */}
          <div className="relative z-10 mx-auto flex max-w-sm items-center gap-2 rounded-2xl border-[3px] border-black/60 bg-slate-900/85 px-2.5 py-1.5 shadow-[0_4px_0_rgba(0,0,0,.55)]">
            <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl border-2 border-white/70 text-xl" style={{background:league.grad}}>{league.emoji}</span>
            <span className="min-w-0 flex-1">
              <span className="flex items-center gap-1.5 font-heading text-lg font-extrabold leading-none text-white">
                🏆 {trophies.toLocaleString("en-US")}
                <span className="truncate text-xs font-black text-amber-300">{t2(lang,"league_"+league.id)}</span>
              </span>
              <span className="mt-1 block h-2.5 overflow-hidden rounded-full border border-black/60 bg-black/50">
                <span className="block h-full bg-gradient-to-r from-amber-300 to-orange-500" style={{width:(league.progress*100)+"%"}} />
              </span>
            </span>
            <span className="shrink-0 rounded-full border-2 border-white bg-orange-600 px-2 py-0.5 text-[11px] font-black text-white">{t(lang,"home_only1")}</span>
          </div>
          <h1 className="font-heading relative z-10 mt-1 text-center leading-none">
            <span className="bg-gradient-to-b from-yellow-200 via-amber-400 to-orange-600 bg-clip-text text-4xl font-extrabold text-transparent drop-shadow-[0_3px_0_rgba(124,45,18,.9)]">TRAP TOWN </span>
            <span className="bg-gradient-to-b from-pink-300 via-pink-500 to-purple-700 bg-clip-text text-5xl font-extrabold text-transparent drop-shadow-[0_3px_0_rgba(76,29,149,.95)]">10</span>
          </h1>
          {/* stage: side buttons + character */}
          <div className="relative z-10 mt-1 flex items-start justify-between">
            <div className="flex flex-col gap-2 pt-2">
              <Link to="/shop" className={sideBtn} style={{background:"linear-gradient(180deg,#f59e0b,#b45309)"}}><span className="text-2xl">🛍️</span>{t(lang,"shop")}</Link>
              <Link to="/cards" className={sideBtn} style={{background:"linear-gradient(180deg,#ec4899,#be185d)"}}><span className="text-2xl">🎴</span>{t(lang,"cards")}{ownedCount>0 && <span className="rounded-full bg-white px-1.5 text-[10px] text-pink-700">{ownedCount}</span>}</Link>
              <button onClick={openWheel} disabled={busy} className={sideBtn} style={{background:"linear-gradient(180deg,#a855f7,#6d28d9)"}}><span className="text-2xl">🎡</span>{t(lang,"wheel")}{wheelReady && <span className="badge-dot">!</span>}</button>
            </div>
            <div className="relative flex flex-col items-center px-1 pt-1">
              <div className="animate-mascot relative text-[104px] leading-none drop-shadow-[0_14px_14px_rgba(0,0,0,.45)] sm:text-[128px]" aria-hidden="true">
                🦊<span className="absolute -right-3 -top-3 rotate-12 text-4xl">👑</span>
              </div>
              <div className="mt-1 flex items-center gap-1.5 rounded-full border-2 border-black/60 bg-slate-900/85 px-3 py-1 text-sm font-black text-white">
                <span>🏆 {trophies}</span><span className="text-amber-300">·</span><span>{league.emoji} {t2(lang,"league_"+league.id)}</span>
                {profile && (profile.daily_streak||0)>0 && <span className="text-orange-300">🔥{profile.daily_streak}</span>}
              </div>
              <p className="mt-1.5 max-w-[190px] rounded-2xl border-2 border-black/40 bg-white/95 px-2.5 py-1 text-center text-xs font-bold leading-snug text-indigo-950">“{t(lang,lineKey)}”</p>
            </div>
            <div className="flex flex-col gap-2 pt-2">
              <Link to="/friends" className={sideBtn} style={{background:"linear-gradient(180deg,#38bdf8,#0369a1)"}}><span className="text-2xl">👥</span>{t(lang,"team")}</Link>
              <Link to="/tournament" className={sideBtn} style={{background:"linear-gradient(180deg,#f97316,#c2410c)"}}><span className="text-2xl">🏆</span>{t(lang,"tournament")}</Link>
              <Link to="/leaderboard" className={sideBtn} style={{background:"linear-gradient(180deg,#22c55e,#15803d)"}}><span className="text-2xl">📊</span>{t(lang,"ranks")}</Link>
            </div>
          </div>
          {/* bottom row: Trap Pass left, mode + PLAY right */}
          <div className="relative z-10 mt-2 flex items-end justify-between gap-2">
            <Link to="/achievements" className="w-[42%] max-w-[190px] rounded-2xl border-[3px] border-black/60 bg-gradient-to-b from-yellow-300 to-amber-500 p-2 shadow-[0_5px_0_rgba(0,0,0,.55)] active:translate-y-0.5">
              <span className="flex items-center justify-between gap-1">
                <span className="font-heading text-sm font-extrabold leading-none text-amber-950">🎟️ TRAP PASS</span>
                <span className="grid h-8 w-8 shrink-0 place-items-center rounded-lg border-2 border-black/50 bg-slate-900 font-heading text-base font-extrabold text-white">{tier}</span>
              </span>
              <span className="mt-1.5 block h-3 overflow-hidden rounded-full border border-black/60 bg-black/40">
                <span className="block h-full bg-gradient-to-r from-cyan-300 to-fuchsia-500" style={{width:Math.min(100,(xp%100))+"%"}} />
              </span>
              <span className="mt-1 block text-[11px] font-black leading-none text-amber-950">XP {xp%100}/100 · {t4(lang,"pass_tier",{n:tier})}/30</span>
            </Link>
            <div className="flex w-[54%] max-w-[260px] flex-col gap-1.5">
              <button onClick={beginDaily} disabled={busy} className="relative flex items-center justify-center gap-1.5 rounded-xl border-[3px] border-black/60 bg-slate-900/90 px-2 py-1.5 text-sm font-black text-white shadow-[0_4px_0_rgba(0,0,0,.55)] active:translate-y-0.5">
                <Flame className="h-4 w-4 text-orange-400" /> {t4(lang,"dc_title")} · {t(lang,"map")} {profile?.current_map||1}/10
                {dailyReady && <span className="badge-dot">!</span>}
              </button>
              <button onClick={begin} disabled={busy}
                className="btn-3d animate-play h-[68px] w-full !rounded-2xl border-[3px] !border-black/60 text-3xl !text-amber-950 shadow-[0_6px_0_rgba(0,0,0,.6)]"
                style={{background:"linear-gradient(180deg,#fde047,#f59e0b)"}}>
                {t(lang,"play")} ▶
              </button>
            </div>
          </div>
        </section>
        );
      })()}
      <div className="mx-auto mt-3 max-w-sm">
        {(() => {
          const beat = currentBeatTarget(profile?.nickname || "");
          if (!beat) return null;
          return (
            <p role="status" className="mb-3 rounded-2xl border-2 border-amber-300/70 bg-indigo-950/70 px-3 py-2.5 text-center text-sm font-black leading-snug text-amber-200">
              {beat.nick
                ? t4(lang, "beat_banner", { name: beat.nick, level: beat.level, score: beat.score.toLocaleString("en-US") })
                : t4(lang, "beat_bannerNoNick", { level: beat.level, score: beat.score.toLocaleString("en-US") })}
            </p>
          );
        })()}
        <Link to="/map" className="btn-3d btn-blue min-h-12 w-full px-2 py-1.5 text-base leading-tight">
          <MapIcon className="h-5 w-5" /> {t(lang, "map")} {profile?.current_map || 1}/10
        </Link>
        <GuideButton className="btn-3d btn-purple mt-3 w-full px-3 py-2.5 text-white" />
      </div>
      <EventBanner />

      {dailyClaimable && (
        <div className="mx-auto mt-4 max-w-md">
          <DailyRewardCard profile={profile} onClaim={onClaimDaily} busy={busy} />
        </div>
      )}

      {/* Conversion offers right under PLAY: raffle + 5,000-coin social gift */}
      {!IS_PORTAL && <Campaign24 registered={registered} />}
      {!IS_PORTAL && <RaffleBanner registered={registered} />}
      <SocialGiftBanner ensureProfile={ensureProfile} />

      {/* TOURNAMENTS — big, always-visible entry with real entry/prizes.
          Portal build: hidden (account-backed mode). */}
      {!IS_PORTAL && (
      <Link to="/tournament" aria-label={t4(lang, "tourn_enter")}
        className="relative mx-auto mt-4 block max-w-md overflow-hidden rounded-[28px] border-[3px] border-white p-4 shadow-[0_8px_0_rgba(30,27,75,.55),0_18px_30px_rgba(0,0,0,.4)] active:scale-[0.98]"
        style={{ background: "linear-gradient(150deg,#d97706,#be185d 55%,#7c3aed)" }}>
        <span className="flex items-center gap-3">
          <span className="animate-bounce-soft text-5xl drop-shadow-[0_6px_8px_rgba(0,0,0,.45)]">🏆</span>
          <span className="min-w-0 flex-1">
            <span className="font-heading block text-2xl font-extrabold leading-tight text-white text-outline">
              {t(lang, "tournament")}
            </span>
            <span className="block text-sm font-black leading-snug text-white text-outline-sm">
              {t4(lang, "tourn_cardDesc")}
            </span>
          </span>
          <span className="btn-3d btn-gold shrink-0 px-3 py-2 text-sm">{t4(lang, "tourn_enter")} <span aria-hidden="true" className="inline-block rtl:-scale-x-100">›</span></span>
        </span>
        <span className="mt-3 grid grid-cols-2 gap-2">
          {tourneys.map((d) => (
            <span key={d.id} className="rounded-2xl border-2 border-white/60 bg-black/35 px-3 py-2 text-center">
              <span className="font-heading block truncate text-sm font-extrabold text-white text-outline-sm">
                {d.emoji} {t2(lang, "cup_" + d.id + "_name")}
              </span>
              <span className="block text-xs font-black text-amber-200">
                {t2(lang, "entryWin", { a: d.entry, b: d.prizes[0].coins, c: d.prizes[0].gems })} · +{d.prizes[0].trophies} 🏆
              </span>
            </span>
          ))}
        </span>
        {!registered && (
          <span className="mt-2 block text-center text-xs font-black text-white text-outline-sm">
            {t4(lang, "tourn_guestNote")}
          </span>
        )}
      </Link>
      )}

      {/* nickname for guests */}
      {!profile && (
        <div className="panel-cartoon mx-auto mt-4 max-w-sm p-3.5">
          <label htmlFor="nickname" className="font-heading block text-center text-lg font-extrabold text-indigo-950">
            👋 {t(lang, "nickname")}
          </label>
          <input
            id="nickname" value={nick} onChange={(e) => setNick(e.target.value)}
            maxLength={16} placeholder={t(lang, "home_nickPlaceholder")} autoComplete="off"
            className="mt-2 w-full rounded-2xl border-[3px] border-indigo-200 bg-white px-4 py-3 text-center text-lg font-bold text-indigo-950 placeholder:text-indigo-500 focus:border-pink-400 focus:outline-none"
          />
          <p className="mt-1.5 text-center text-sm font-semibold text-indigo-900/80">
            {t(lang, "guest")}
          </p>
        </div>
      )}

      {/* free stuff: wheel / invite / ad coins (guests: cards / shop) */}
      <div className="mx-auto mt-3 grid max-w-md grid-cols-3 gap-2.5">
        <button onClick={openWheel} disabled={busy} className={`${chipCls} btn-purple`}>
          <span>🎡 {t(lang, "wheel")}</span>
          <span className="block h-[14px] text-[11px] font-black leading-[14px]">{wheelReady ? t(lang, "freeBadge") : ""}</span>
          {wheelReady && <span className="badge-dot">!</span>}
        </button>
        {profile && !IS_PORTAL ? (
          <button onClick={() => setInvite(true)} className={`${chipCls} btn-pink`}>
            <span>👥 {t(lang, "invite")}</span>
            <span className="block h-[14px] text-[11px] font-black leading-[14px]">{t(lang, "pop_upToCoins")}</span>
          </button>
        ) : (
          <Link to="/cards" className={`${chipCls} btn-pink`}>
            <span>🎴 {t(lang, "cards")}</span>
            <span className="block h-[14px] text-[11px] font-black leading-[14px]">{t(lang, "newBadge")}</span>
          </Link>
        )}
        {profile && !IS_PORTAL ? (
          <button onClick={() => setAd(true)} disabled={adLeft <= 0} className={`${chipCls} btn-gold`}>
            <span>📺 +{AD_COIN_REWARD} 🪙</span>
            <span className="block h-[14px] text-[11px] font-black leading-[14px]">{t(lang, "freeBadge")}</span>
            {adLeft > 0 && <span className="badge-dot">{adLeft}</span>}
          </button>
        ) : (
          <Link to="/shop" className={`${chipCls} btn-gold`}>
            <span>🛍️ {t(lang, "shop")}</span>
            <span className="block h-[14px] text-[11px] font-black leading-[14px]" />
          </Link>
        )}
      </div>

      {profile && today && (profile.last_daily_claim === today.key || !dailyReady) && (() => {
        const { h: hoursLeft, m: minsLeft } = resetCountdown(now);
        const nextReward = DAILY_REWARDS[(profile.daily_streak || 0) % 7];
        return (
          <section className="mx-auto mt-3 max-w-md rounded-3xl border-2 border-amber-300/70 bg-indigo-950/70 px-4 py-3 text-center" aria-label={t4(lang, "home_tomorrowTitle")}>
            <p className="font-heading text-base font-extrabold text-amber-300">{t4(lang, "home_tomorrowTitle")}</p>
            <p className="mt-1 flex flex-wrap items-center justify-center gap-x-3 gap-y-0.5 text-sm font-black text-white">
              {profile.last_daily_claim === today.key && <span>{t4(lang, "home_tomorrowReward", { n: nextReward.coins })}</span>}
              <span>{t4(lang, "home_tomorrowDaily", { h: hoursLeft, m: minsLeft })}</span>
              {(profile.daily_streak || 0) > 0 && <span>{t4(lang, "home_streakRisk", { n: profile.daily_streak })}</span>}
            </p>
          </section>
        );
      })()}

      {activeEvent() && (
        <div className="arena-banner mx-auto mt-4 max-w-md px-4 py-3 text-center" role="status">
          <p className="font-heading relative text-xl font-extrabold text-white text-outline">
            {activeEvent().emoji} {activeEvent().id === "weekend" ? t(lang, "event_weekend") : activeEvent().name} — {activeEvent().id === "weekend" ? t(lang, "event_weekend_desc") : activeEvent().desc}
          </p>
        </div>
      )}

      {/* secondary modes, collapsed so PLAY stays the focus */}
      <Collapsible title={t4(lang, "home_morePlay")} badge={queueCount > 0 ? queueCount : null}>
      <section className="grid grid-cols-2 gap-2.5" aria-label={t(lang, "home_battleModes")}>
        <Link to={IS_PORTAL ? "/map" : "/friends"} className="mode-tile px-2 py-3 text-center"
          style={{ background: "linear-gradient(165deg,#ef4444,#7c3aed)" }}>
          <span className="relative z-10 block text-4xl drop-shadow">{IS_PORTAL ? "🗺️" : "⚔️"}</span>
          <span className="font-heading relative z-10 block text-sm font-extrabold leading-tight text-outline-sm">{t(lang, IS_PORTAL ? "map" : "live")}</span>
          <span className="relative z-10 block text-[11px] font-black text-white text-outline-sm">{IS_PORTAL ? `${profile?.current_map || 1}/10` : queueCount > 0 ? t(lang, "home_waitingNow").replace("{n}", queueCount) : t(lang, "vsReal")}</span>
        </Link>
        <Link to="/leaderboard" className="mode-tile px-2 py-3 text-center"
          style={{ background: "linear-gradient(165deg,#0284c7,#047857)" }}>
          <span className="relative z-10 block text-4xl drop-shadow">{leagueFor(profile?.trophies || 0).emoji}</span>
          <span className="font-heading relative z-10 block text-sm font-extrabold leading-tight text-outline-sm">{(() => { const lg = leagueFor(profile?.trophies || 0); const s = t(lang, "league_" + lg.id); return (s === "league_" + lg.id ? lg.name : s).toUpperCase(); })()}</span>
          <span className="relative z-10 block text-[11px] font-black text-white text-outline-sm">{t(lang, "home_trophiesLeague").replace("{n}", profile?.trophies || 0)}</span>
        </Link>
      </section>

      {rival && (
        <Link to="/leaderboard" className="mt-3 flex items-center gap-3 rounded-3xl border-2 border-white/50 bg-black/35 p-3.5">
          <span className="text-3xl">{rival === "top" ? "👑" : "🎯"}</span>
          <span className="min-w-0 flex-1 text-sm font-black leading-snug text-white">
            {rival === "top"
              ? t4(lang, "rival_top")
              : t4(lang, "rival_next", { emoji: rival.emoji, name: rival.nickname, level: rival.level, score: rival.score.toLocaleString("en-US") })}
          </span>
          <span aria-hidden="true" className="inline-block text-2xl text-white rtl:-scale-x-100">›</span>
        </Link>
      )}

      {profile && (() => {
        const next = TROPHY_ROAD.find((r) => (profile.trophies || 0) < r.at);
        if (!next) return null;
        return (
          <Link to={IS_PORTAL ? "/leaderboard" : "/tournament"} className="mt-3 flex items-center gap-3 rounded-3xl border-2 border-white/50 bg-black/35 p-3.5">
            <span className="text-3xl">🏆</span>
            <span className="min-w-0 flex-1">
              <span className="font-heading block font-extrabold text-white text-outline-sm">{t(lang, "home_nextTrophy").replace("{label}", next.label)}</span>
              <span className="block text-sm font-bold text-white/90">{t(lang, "home_trophiesToGo").replace("{n}", next.at - (profile.trophies || 0))}</span>
            </span>
            <span aria-hidden="true" className="inline-block text-2xl rtl:-scale-x-100">›</span>
          </Link>
        );
      })()}
      </Collapsible>

      {/* equipped cards */}
      <section className="panel-dark mx-auto mt-4 max-w-md p-4">
        <div className="flex items-center justify-between">
          <p className="font-heading text-lg font-extrabold text-white text-outline-sm">🎴 {t(lang, "battleCards")}</p>
          <Link to="/cards" className="btn-3d btn-pink px-4 py-1.5 text-sm">{t(lang, "openPacks")}</Link>
        </div>
        <p className="mt-1 text-sm font-bold text-white/90">{t4(lang, "home_cardsHint")}</p>
        <div className="mx-auto mt-3 grid max-w-sm grid-cols-3 gap-3">
          {[0, 1, 2].map((i) => equipped[i] ? (
            <Link key={equipped[i]} to="/cards" className="block">
              <BattleCard id={equipped[i]} count={profile.cards?.[equipped[i]]} equipped small />
            </Link>
          ) : (
            <Link key={i} to="/cards"
              className="grid min-h-[150px] place-items-center rounded-[20px] border-[3px] border-dashed border-white/50 bg-white/[0.07] text-center active:scale-95">
              <span className="animate-wiggle text-4xl">🎴</span>
              <span className="px-1 text-xs font-bold text-white/80">
                {ownedCount > 0 ? t(lang, "home_tapEquip") : t(lang, "home_firstCard")}
              </span>
            </Link>
          ))}
        </div>
      </section>

      {profile && (
        <>
          <div className="mx-auto mt-4 grid max-w-md grid-cols-3 gap-2.5">
            <Stat emoji="🏁" label={t(lang, "bestLevel")} value={profile.best_level || 0} />
            <Stat emoji="⭐" label={t(lang, "bestScore")} value={Number(profile.best_score || 0).toLocaleString("en-US")} />
            <Stat emoji="🎮" label={t(lang, "runs")} value={profile.games_played || 0} />
          </div>

          <Collapsible title={t4(lang, "home_rewardsTitle")} badge={claimable > 0 ? claimable : null}>
          <Link to="/achievements" className="block rounded-3xl border-2 border-white/50 bg-black/35 p-3">
            <span className="flex items-center justify-between text-sm font-black text-white">
              <span>{t4(lang, "pass_title")}</span>
              <span className="text-cyan-200">⭐ {t4(lang, "pass_xp", { n: profile.xp || 0 })}
                {Array.from({ length: 30 }, (_, i) => i + 1).some((tier) => (profile.xp || 0) >= tier * 100 && !(profile.pass_claimed || []).includes(tier)) && (
                  <span className="ms-2 rounded-full bg-amber-400 px-2 py-0.5 text-[11px] font-black text-[#0a0714]">🎁 {t4(lang, "pass_claim")}</span>
                )}
              </span>
            </span>
            <span className="mt-2 block h-3 overflow-hidden rounded-full border border-white/30 bg-black/40">
              <span className="block h-full bg-gradient-to-r from-cyan-300 to-fuchsia-500 transition-all"
                style={{ width: Math.min(100, ((profile.xp || 0) / 3000) * 100) + "%" }} />
            </span>
            {nextPassTier(profile.xp || 0) && (
              <span className="mt-1.5 block text-center text-xs font-black text-cyan-200">
                {t4(lang, "pass_toGo", {
                  n: nextPassTier(profile.xp || 0).xp - (profile.xp || 0),
                  tier: nextPassTier(profile.xp || 0).tier,
                  coins: nextPassTier(profile.xp || 0).coins,
                })}
              </span>
            )}
          </Link>

          <div className="mt-3">
            <DailyChallengeCard profile={profile}
              onPlay={() => {
                const beat = currentBeatTarget(profile?.nickname || "");
                goPlay({ daily: today?.key || todayKey(),
                  ...(beat ? { rival: beat.nick, beat: beat.score, lvl: beat.level } : {}) });
              }} />
          </div>
          {!dailyClaimable && (
            <div className="mt-3">
              <DailyRewardCard profile={profile} onClaim={onClaimDaily} busy={busy} />
            </div>
          )}
          <div className="mt-3">
            <MissionsCard profile={profile} onClaim={onClaimMission} compact />
          </div>

          <section className="mt-3 rounded-3xl border-2 border-white/50 bg-black/35 p-4" aria-label={t(lang, "quests")}>
            <p className="font-heading text-lg font-extrabold text-white text-outline-sm">📜 {t(lang, "quests")}</p>
            <div className="mt-2 space-y-2">
              {dailyQuests(today?.key || "").map((q) => {
                const dq = profile.daily_quests?.date === today?.key ? profile.daily_quests : null;
                const val = dq?.[q.metric] || 0;
                const claimed = (dq?.claimed || []).includes(q.id);
                const done = val >= q.target;
                return (
                  <div key={q.id} className="flex items-center gap-2 rounded-2xl border-2 border-white/30 bg-black/25 px-3 py-2">
                    <span className="text-xl">{claimed ? "✅" : done ? "🎁" : "🎯"}</span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-sm font-black text-white">{(() => { const s = t(lang, "quest_" + q.id); return s === "quest_" + q.id ? q.title : s; })()}</span>
                      <span className="block text-xs font-bold text-white/90">{Math.min(val, q.target)}/{q.target} · +{q.coins} 🪙{q.gems ? ` +${q.gems} 💎` : ""}</span>
                    </span>
                    <button disabled={!done || claimed}
                      onClick={async () => { const r = await claimDailyQuest(q); if (r?.ok) { claimFx(); toast.success(t(lang, "home_questDone").replace("{n}", q.coins)); } }}
                      className="btn-3d btn-gold shrink-0 px-3 py-1.5 text-sm disabled:opacity-45">
                      {claimed ? t(lang, "doneBtn") : t(lang, "claimBtn").toUpperCase()}
                    </button>
                  </div>
                );
              })}
            </div>
          </section>

          <Link to="/achievements"
            className="mt-3 block text-center text-base font-bold text-white text-outline-sm">
            {t(lang, "home_allMissions")}
          </Link>
          </Collapsible>
        </>
      )}

      {!registered && (
        <div className="mx-auto mt-4 max-w-md">
          <RegisterPrompt
            context={user ? t(lang, "home_regFinish") : t(lang, "home_regGuest")}
          />
        </div>
      )}

      {/* Install card only after proven engagement (daily claim / streak),
          never on a first home visit — see PwaPrompt. */}
      <InstallPrompt eligible={!!profile && ((profile.games_played || 0) >= 1
        && profile.last_daily_claim === today?.key || (profile.daily_streak || 0) > 0)} />

      {registered && (
        <div className="panel-cartoon mx-auto mt-4 flex max-w-md items-center gap-2.5 px-4 py-3">
          <span className="text-2xl">✅</span>
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-extrabold text-indigo-950">
              {profile?.email || user?.email || t(lang, "home_accountLinked")}
            </p>
            <p className="text-xs font-bold uppercase tracking-wide text-emerald-600">
              {t(lang, "home_progressSaved")}
            </p>
          </div>
        </div>
      )}

      <FollowUs />
      <WheelPopup open={wheel} onClose={() => setWheel(false)} />
      <InvitePopup open={invite} onClose={() => setInvite(false)} />
      <RewardedHeartModal open={ad} onClose={() => setAd(false)} remaining={adLeft}
        rewardLabel={`+${AD_COIN_REWARD} 🪙`}
        onComplete={async () => { const r = await claimAdCoins(); return !!r?.ok; }} />
    </div>
  );
}

// Secondary home sections, collapsed by default: one clear header row
// (with a badge when something inside needs attention), tap to unfold.
function Collapsible({ title, badge, children }) {
  const [open, setOpen] = useState(false);
  return (
    <section className="panel-dark mx-auto mt-4 max-w-md p-3.5">
      <button onClick={() => setOpen(!open)} aria-expanded={open}
        className="flex w-full items-center justify-between gap-2 text-start">
        <span className="font-heading text-lg font-extrabold text-white text-outline-sm">{title}</span>
        <span className="flex shrink-0 items-center gap-2">
          {badge != null && (
            <span className="grid h-6 min-w-6 place-items-center rounded-full border-2 border-white bg-rose-600 px-1 text-xs font-black text-white">{badge}</span>
          )}
          <span aria-hidden="true" className={`text-2xl font-black leading-none text-white transition-transform ${open ? "rotate-180" : ""}`}>▾</span>
        </span>
      </button>
      {open && <div className="mt-3">{children}</div>}
    </section>
  );
}

function Stat({ emoji, label, value }) {
  return (
    <div className="panel-cartoon px-2 py-2.5 text-center">
      <p className="text-xl leading-none">{emoji}</p>
      <p className="font-heading mt-1 text-xl font-extrabold leading-none text-indigo-950">{value}</p>
      <p className="mt-0.5 text-xs font-bold uppercase tracking-wide text-indigo-900/80">{label}</p>
    </div>
  );
}
