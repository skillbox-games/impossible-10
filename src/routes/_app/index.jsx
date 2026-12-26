import { useEffect, useState } from "react";
import { Link, createFileRoute, useNavigate } from "@tanstack/react-router";
import { Flame, Map as MapIcon } from "lucide-react";
import { toast } from "sonner";
import { RegisterPrompt } from "@/components/game/RegisterPrompt";
import { WelcomeGate } from "@/components/game/WelcomeGate";
import { OnboardingTour } from "@/components/game/OnboardingTour";
import { HomePopups, WheelPopup, InvitePopup } from "@/components/game/Popups";
import { BattleCard } from "@/components/game/BattleCards";
import { RewardedHeartModal } from "@/components/game/RewardedHeartModal";
import { AD_COIN_DAILY_CAP, AD_COIN_REWARD } from "@/lib/rewardedAds";
import { DailyRewardCard } from "@/components/home/DailyRewardCard";
import { DailyChallengeCard } from "@/components/home/DailyChallengeCard";
import { t4 } from "@/lib/i18n4";
import { MissionsCard } from "@/components/home/MissionsCard";
import { useProfile } from "@/lib/ProfileContext";
import { useAuth } from "@/lib/AuthContext";
import { NICK_KEY } from "@/lib/gameData";
import { normalizeNick, randomGuestNick, todayKey } from "@/lib/gameLogic";
import { isRegistered } from "@/lib/discount";
import { TROPHY_ROAD, fetchQueue, leagueFor } from "@/lib/tournaments";
import { activeEvent, dailyQuests, nextPassTier } from "@/lib/economy";
import { BOTS, botSnapshot } from "@/lib/bots";
import { t, useLang } from "@/lib/i18n";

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
  const { profile, ready, startProfile, claimDaily, claimMission, claimAdCoins, claimDailyQuest } = useProfile();
  const { user } = useAuth();
  const [nick, setNick] = useState("");
  const [busy, setBusy] = useState(false);
  const [today, setToday] = useState(null);
  const [wheel, setWheel] = useState(false);
  const [invite, setInvite] = useState(false);
  const [ad, setAd] = useState(false);
  const [lineKey] = useState(() => LINE_KEYS[Math.floor(Math.random() * LINE_KEYS.length)]);
  const [installEvt, setInstallEvt] = useState(null);
  const [queueCount, setQueueCount] = useState(0);
  useEffect(() => {
    if (!profile?.nickname) return;
    fetchQueue(profile.nickname).then((q) => setQueueCount(q?.length || 0)).catch(() => {});
  }, [profile?.nickname]);
  useEffect(() => {
    const onPrompt = (e) => { e.preventDefault(); setInstallEvt(e); };
    window.addEventListener("beforeinstallprompt", onPrompt);
    return () => window.removeEventListener("beforeinstallprompt", onPrompt);
  }, []);
  const navigate = useNavigate();

  useEffect(() => {
    setNick(window.localStorage.getItem(NICK_KEY) || "");
    setToday({ key: todayKey() });
  }, []);

  const goPlay = (search) => navigate({ to: "/play", search });

  const begin = async () => {
    if (!ready) return;
    if (profile) return goPlay({ nick: profile.nickname, map: profile.current_map || 1 });
    // First-run quick play: an empty/short nickname never blocks PLAY —
    // auto-pick a fun guest name (registration can claim a real one later).
    let clean = normalizeNick(nick);
    if (clean.length < 2) { clean = randomGuestNick(); setNick(clean); }
    setBusy(true);
    try {
      const p = await startProfile(clean);
      if (p) goPlay({ nick: p.nickname });
    } finally {
      setBusy(false);
    }
  };

  const onClaimDaily = async () => {
    const res = await claimDaily();
    if (res?.ok) {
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

  return (
    <div>
      <WelcomeGate />
      <OnboardingTour />
      <HomePopups />

      {/* logo */}
      <header className="relative text-center">
        <div className="animate-wiggle inline-block rounded-full border-[3px] border-white bg-gradient-to-b from-amber-300 to-orange-500 px-4 py-1 shadow-[0_5px_0_#9a3412]">
          <span className="font-heading text-sm font-extrabold tracking-wide text-white text-outline-sm">
            {t(lang, "home_only1")}
          </span>
        </div>
        <h1 className="font-heading mt-2 leading-[0.82]">
          <span className="block -rotate-2 bg-gradient-to-b from-yellow-200 via-amber-400 to-orange-600 bg-clip-text text-[3.4rem] font-extrabold text-transparent drop-shadow-[0_4px_0_rgba(124,45,18,.9)] sm:text-7xl">
            TRAP TOWN
          </span>
          <span className="mt-1 inline-block rotate-1 bg-gradient-to-b from-pink-300 via-pink-500 to-purple-700 bg-clip-text text-[4.2rem] font-extrabold text-transparent drop-shadow-[0_5px_0_rgba(76,29,149,.95)] sm:text-8xl">
            10
          </span>
        </h1>
        <p className="font-heading mt-1 text-base font-bold text-white text-outline-sm">
          {t(lang, "tagline")}
        </p>
      </header>

      {/* hero: side icons + mascot */}
      <section className="relative mt-4 flex items-start justify-between gap-1">
        <div className="flex flex-col gap-2.5 pt-2">
          <SideIcon emoji="🎡" label={t(lang, "wheel")} badge={wheelReady ? t(lang, "freeBadge") : null}
            bg="linear-gradient(180deg,#f9a8d4,#db2777)" onClick={() => setWheel(true)} />
          <SideIcon emoji="🎴" label={t(lang, "cards").toUpperCase()} badge={ownedCount > 0 ? ownedCount : t(lang, "newBadge")}
            bg="linear-gradient(180deg,#c4b5fd,#7c3aed)" to="/cards" />
          <SideIcon emoji="🛍️" label={t(lang, "shop").toUpperCase()}
            bg="linear-gradient(180deg,#fcd34d,#d97706)" to="/shop" />
        </div>

        <div className="mascot-stage relative flex flex-1 flex-col items-center px-1">
          <span className="sparkle absolute left-2 top-4 text-2xl">✨</span>
          <span className="sparkle absolute right-2 top-14 text-xl" style={{animationDelay:".6s"}}>⭐</span>
          <div className="rays pointer-events-none absolute top-2 h-56 w-56" />
          <div className="animate-mascot relative grid h-36 w-36 place-items-center rounded-full border-4 border-white bg-gradient-to-b from-sky-300 via-sky-400 to-blue-600 text-[84px] shadow-[0_10px_0_rgba(30,27,75,.55),0_24px_40px_rgba(0,0,0,.4)] sm:h-44 sm:w-44 sm:text-[104px]">
            🦊
            <span className="absolute -right-2 -top-2 rotate-12 text-4xl drop-shadow">👑</span>
          </div>
          <div className="panel-cartoon relative z-10 -mt-3 max-w-[260px] px-4 py-2 text-center">
            <p className="text-sm font-bold leading-snug text-indigo-950">“{t(lang, lineKey)}”</p>
          </div>
          {profile && (profile.daily_streak || 0) > 0 && (
            <span className="mt-2 rounded-full border-[2.5px] border-white bg-orange-500 px-3 py-0.5 text-sm font-black text-white shadow-[0_4px_0_#9a3412]">
              {t(lang, "home_dayStreak").replace("{n}", profile.daily_streak)}
            </span>
          )}
        </div>

        <div className="flex flex-col gap-2.5 pt-2">
          <SideIcon emoji="⚔️" label="1v1" badge="VS"
            bg="linear-gradient(180deg,#fca5a5,#dc2626)" to="/friends" />
          <SideIcon emoji="🏆" label={t(lang, "home_tourneyShort")}
            bg="linear-gradient(180deg,#fde68a,#f59e0b)" to="/tournament" />
          <SideIcon emoji="👑" label={t(lang, "ranks")}
            bg="linear-gradient(180deg,#6ee7b7,#059669)" to="/leaderboard" />
        </div>
      </section>

      {/* nickname for guests */}
      {!profile && (
        <div className="panel-cartoon mx-auto mt-5 max-w-sm p-4">
          <label htmlFor="nickname" className="font-heading block text-center text-lg font-extrabold text-indigo-950">
            👋 {t(lang, "nickname")}
          </label>
          <input
            id="nickname" value={nick} onChange={(e) => setNick(e.target.value)}
            maxLength={16} placeholder={t(lang, "home_nickPlaceholder")} autoComplete="off"
            className="mt-2 w-full rounded-2xl border-[3px] border-indigo-200 bg-white px-4 py-3 text-center text-lg font-bold text-indigo-950 placeholder:text-indigo-300 focus:border-pink-400 focus:outline-none"
          />
          <p className="mt-1.5 text-center text-sm font-semibold text-indigo-900/60">
            {t(lang, "guest")}
          </p>
        </div>
      )}

      {/* PLAY */}
      <div className="mx-auto mt-5 max-w-sm">
        <button onClick={begin} disabled={busy || !ready}
          className="btn-3d btn-green animate-play h-[84px] w-full text-4xl">
          ▶ {t(lang, "play")}
        </button>
        <div className="mt-3 grid grid-cols-2 gap-3">
          <button onClick={() => goPlay({ daily: today?.key || "" })}
            className="btn-3d btn-orange relative h-14 text-lg">
            <Flame className="h-5 w-5" /> {t(lang, "daily")}
            {dailyReady && <span className="badge-dot">!</span>}
          </button>
          <Link to="/map" className="btn-3d btn-blue h-14 text-lg">
            <MapIcon className="h-5 w-5" /> {t(lang, "map")} {profile?.current_map || 1}/10
          </Link>
        </div>
        <p className="mt-2 text-center text-sm font-bold text-white text-outline-sm">
          {t(lang, "home_unlimitedRetries")} · {today ? new Date().toLocaleDateString(lang, { month: "short", day: "numeric", year: "numeric" }) : t(lang, "home_today")}
        </p>
      </div>

      {activeEvent() && (
        <div className="arena-banner mx-auto mt-5 max-w-md px-4 py-3 text-center" role="status">
          <p className="font-heading relative text-xl font-extrabold text-white text-outline">
            {activeEvent().emoji} {activeEvent().id === "weekend" ? t(lang, "event_weekend") : activeEvent().name} — {activeEvent().id === "weekend" ? t(lang, "event_weekend_desc") : activeEvent().desc}
          </p>
        </div>
      )}

      {/* battle modes */}
      <section className="mx-auto mt-5 grid max-w-md grid-cols-3 gap-2.5" aria-label={t(lang, "home_battleModes")}>
        <Link to="/tournament" className="mode-tile px-2 py-3 text-center"
          style={{ background: "linear-gradient(165deg,#f59e0b,#db2777)" }}>
          <span className="relative z-10 block text-4xl drop-shadow">🏆</span>
          <span className="font-heading relative z-10 block text-sm font-extrabold leading-tight text-outline-sm">{t(lang, "tournament")}</span>
          <span className="relative z-10 block text-[11px] font-bold text-white/90">{t(lang, "winPrizes")}</span>
        </Link>
        <Link to="/friends" className="mode-tile px-2 py-3 text-center"
          style={{ background: "linear-gradient(165deg,#ef4444,#7c3aed)" }}>
          <span className="relative z-10 block text-4xl drop-shadow">⚔️</span>
          <span className="font-heading relative z-10 block text-sm font-extrabold leading-tight text-outline-sm">{t(lang, "live")}</span>
          <span className="relative z-10 block text-[11px] font-bold text-white/90">{queueCount > 0 ? t(lang, "home_waitingNow").replace("{n}", queueCount) : t(lang, "vsReal")}</span>
        </Link>
        <Link to="/leaderboard" className="mode-tile px-2 py-3 text-center"
          style={{ background: "linear-gradient(165deg,#0ea5e9,#059669)" }}>
          <span className="relative z-10 block text-4xl drop-shadow">{leagueFor(profile?.trophies || 0).emoji}</span>
          <span className="font-heading relative z-10 block text-sm font-extrabold leading-tight text-outline-sm">{(() => { const lg = leagueFor(profile?.trophies || 0); const s = t(lang, "league_" + lg.id); return (s === "league_" + lg.id ? lg.name : s).toUpperCase(); })()}</span>
          <span className="relative z-10 block text-[11px] font-bold text-white/90">{t(lang, "home_trophiesLeague").replace("{n}", profile?.trophies || 0)}</span>
        </Link>
      </section>

      {rival && (
        <Link to="/leaderboard" className="panel-dark mx-auto mt-4 flex max-w-md items-center gap-3 p-3.5">
          <span className="text-3xl">{rival === "top" ? "👑" : "🎯"}</span>
          <span className="min-w-0 flex-1 text-sm font-black leading-snug text-white">
            {rival === "top"
              ? t4(lang, "rival_top")
              : t4(lang, "rival_next", { emoji: rival.emoji, name: rival.nickname, level: rival.level, score: rival.score.toLocaleString("en-US") })}
          </span>
          <span className="text-2xl text-white">›</span>
        </Link>
      )}

      {profile && (() => {
        const next = TROPHY_ROAD.find((r) => (profile.trophies || 0) < r.at);
        if (!next) return null;
        return (
          <Link to="/tournament" className="panel-dark mx-auto mt-4 flex max-w-md items-center gap-3 p-3.5">
            <span className="text-3xl">🏆</span>
            <span className="min-w-0 flex-1">
              <span className="font-heading block font-extrabold text-white text-outline-sm">{t(lang, "home_nextTrophy").replace("{label}", next.label)}</span>
              <span className="block text-sm font-bold text-white/70">{t(lang, "home_trophiesToGo").replace("{n}", next.at - (profile.trophies || 0))}</span>
            </span>
            <span className="text-2xl">›</span>
          </Link>
        );
      })()}

      {/* equipped cards */}
      <section className="panel-dark mx-auto mt-5 max-w-md p-4">
        <div className="flex items-center justify-between">
          <p className="font-heading text-lg font-extrabold text-white text-outline-sm">🎴 {t(lang, "battleCards")}</p>
          <Link to="/cards" className="btn-3d btn-pink px-4 py-1.5 text-sm">{t(lang, "openPacks")}</Link>
        </div>
        <div className="mx-auto mt-3 grid max-w-sm grid-cols-3 gap-3">
          {[0, 1, 2].map((i) => equipped[i] ? (
            <Link key={equipped[i]} to="/cards" className="block">
              <BattleCard id={equipped[i]} level={profile.cards?.[equipped[i]]} equipped small />
            </Link>
          ) : (
            <Link key={i} to="/cards"
              className="grid min-h-[132px] place-items-center rounded-[20px] border-[3px] border-dashed border-white/50 bg-white/[0.07] text-center active:scale-95">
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

          <Link to="/achievements" className="panel-dark mx-auto mt-4 block max-w-md p-3">
            <span className="flex items-center justify-between text-sm font-black text-white">
              <span>{t4(lang, "pass_title")}</span>
              <span className="text-cyan-200">⭐ {t4(lang, "pass_xp", { n: profile.xp || 0 })}
                {Array.from({ length: 20 }, (_, i) => i + 1).some((tier) => (profile.xp || 0) >= tier * 100 && !(profile.pass_claimed || []).includes(tier)) && (
                  <span className="ms-2 rounded-full bg-amber-400 px-2 py-0.5 text-[11px] font-black text-[#0a0714]">🎁 {t4(lang, "pass_claim")}</span>
                )}
              </span>
            </span>
            <span className="mt-2 block h-3 overflow-hidden rounded-full border border-white/30 bg-black/40">
              <span className="block h-full bg-gradient-to-r from-cyan-300 to-fuchsia-500 transition-all"
                style={{ width: Math.min(100, ((profile.xp || 0) / 2000) * 100) + "%" }} />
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

          <div className="mx-auto mt-4 max-w-md">
            <DailyChallengeCard profile={profile}
              onPlay={() => goPlay({ daily: today?.key || todayKey() })} />
          </div>
          <div className="panel-dark mx-auto mt-4 max-w-md p-3">
            <DailyRewardCard profile={profile} onClaim={onClaimDaily} busy={busy} />
          </div>
          <div className="panel-dark mx-auto mt-4 max-w-md p-3">
            <MissionsCard profile={profile} onClaim={onClaimMission} compact />
          </div>

          <section className="panel-dark mx-auto mt-4 max-w-md p-4" aria-label={t(lang, "quests")}>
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
                      <span className="block text-xs font-bold text-white/65">{Math.min(val, q.target)}/{q.target} · +{q.coins} 🪙{q.gems ? ` +${q.gems} 💎` : ""}</span>
                    </span>
                    <button disabled={!done || claimed}
                      onClick={async () => { const r = await claimDailyQuest(q); if (r?.ok) toast.success(t(lang, "home_questDone").replace("{n}", q.coins)); }}
                      className="btn-3d btn-gold shrink-0 px-3 py-1.5 text-sm disabled:opacity-45">
                      {claimed ? t(lang, "doneBtn") : t(lang, "claimBtn").toUpperCase()}
                    </button>
                  </div>
                );
              })}
            </div>
          </section>

          <div className="mx-auto mt-4 grid max-w-md grid-cols-2 gap-3">
            <button onClick={() => setInvite(true)} className="btn-3d btn-purple h-14 text-base">
              👥 {t(lang, "invite")} · 10,000 🪙
            </button>
            <button onClick={() => setAd(true)} disabled={adLeft <= 0}
              className="btn-3d btn-gold relative h-14 text-base">
              📺 +{AD_COIN_REWARD} 🪙 {t(lang, "freeBadge")}
              {adLeft > 0 && <span className="badge-dot">{adLeft}</span>}
            </button>
          </div>
          <Link to="/achievements"
            className="mt-3 block text-center text-base font-bold text-white text-outline-sm">
            {t(lang, "home_allMissions")}
          </Link>
        </>
      )}

      {!registered && (
        <div className="mx-auto mt-4 max-w-md">
          <RegisterPrompt
            context={user ? t(lang, "home_regFinish") : t(lang, "home_regGuest")}
          />
        </div>
      )}

      {installEvt && (
        <button onClick={async () => { installEvt.prompt(); await installEvt.userChoice; setInstallEvt(null); }}
          className="btn-3d btn-blue mx-auto mt-4 flex px-8 py-3 text-lg">{t(lang, "home_install")}</button>
      )}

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

      <WheelPopup open={wheel} onClose={() => setWheel(false)} />
      <InvitePopup open={invite} onClose={() => setInvite(false)} />
      <RewardedHeartModal open={ad} onClose={() => setAd(false)} remaining={adLeft}
        rewardLabel={`+${AD_COIN_REWARD} 🪙`}
        onComplete={async () => { const r = await claimAdCoins(); return !!r?.ok; }} />
    </div>
  );
}

function SideIcon({ emoji, label, badge, bg, to, onClick }) {
  const inner = (
    <>
      <span className="text-[30px] leading-none drop-shadow-[0_3px_3px_rgba(0,0,0,.35)]">{emoji}</span>
      <span>{label}</span>
      {badge != null && <span className="badge-dot">{badge}</span>}
    </>
  );
  const cls = "side-icon";
  const style = { background: bg };
  return to
    ? <Link to={to} className={cls} style={style}>{inner}</Link>
    : <button onClick={onClick} className={cls} style={style}>{inner}</button>;
}

function Stat({ emoji, label, value }) {
  return (
    <div className="panel-cartoon px-2 py-2.5 text-center">
      <p className="text-xl leading-none">{emoji}</p>
      <p className="font-heading mt-1 text-xl font-extrabold leading-none text-indigo-950">{value}</p>
      <p className="mt-0.5 text-xs font-bold uppercase tracking-wide text-indigo-900/55">{label}</p>
    </div>
  );
}
