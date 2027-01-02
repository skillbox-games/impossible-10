import { useEffect, useState } from "react";
import { Link } from "@tanstack/react-router";
import {
  Crown,
  Heart,
  Play,
  RotateCcw,
  Share2,
  Sparkles,
  Timer,
  Trophy,
} from "lucide-react";
import { NeonButton } from "@/components/game/NeonButton";
import { ResultStats } from "@/components/game/ResultStats";
import { ShareCard } from "@/components/game/ShareCard";
import { RewardedHeartModal } from "@/components/game/RewardedHeartModal";
import { RegisterPrompt } from "@/components/game/RegisterPrompt";
import { Mascot } from "@/components/game/Mascot";
import { RANKS, rankFor } from "@/lib/gameData";
import { resetCountdown, todayKey } from "@/lib/gameLogic";
import { safeSessionGet } from "@/lib/storage";
import { rewardedRemaining } from "@/lib/rewardedAds";
import { emojiGrid, formatDuration, inviteUrl, resultShareText } from "@/lib/share";
import { ShareSheet } from "@/components/game/ShareSheet";
import { isRegistered } from "@/lib/discount";
import { cn } from "@/lib/utils";
import { t, useLang } from "@/lib/i18n";
import { useProfile } from "@/lib/ProfileContext";
import { DAILY_REWARDS } from "@/lib/economy";
import { toast } from "sonner";
import { t3 } from "@/lib/i18n3";
import { t2 } from "@/lib/i18n2";
import { t4 } from "@/lib/i18n4";
import { fr } from "@/lib/firstRun";
import { tEvent } from "@/lib/saturdayEvent";
import { IS_PORTAL } from "@/lib/portal";

const BOSS_VICTIM = { min: -1, color: "text-rose-300" };

export function EndScreen({
  level,
  score,
  bestStreak,
  durationMs = 0,
  won,
  newBest = false,
  prevBestScore = 0,
  rewards,
  profile,
  roast,
  reason,
  onReviveVideo,
  onRevive,
  reviveAvailable,
  onPlayAgain,
  busy,
  isDaily = false,
  dateKey = "",
  beatTarget = null,
  firstRun = false,
}) {
  const lang = useLang();
  const [cardOpen, setCardOpen] = useState(false);
  const [videoOpen, setVideoOpen] = useState(false);
  const [sheet, setSheet] = useState(false);
  const [stripClaimed, setStripClaimed] = useState(false);
  const [stripBusy, setStripBusy] = useState(false);
  const { claimDailyQuest, claimMission, claimPassTier } = useProfile();

  const rank = won ? RANKS[0] : level >= 10 ? BOSS_VICTIM : rankFor(level);
  const rankTitle = rank.min < 0 ? t3(lang, "bossVictimTitle") : t3(lang, `rank${rank.min}Title`);
  const rankSub = rank.min < 0 ? t3(lang, "bossVictimSub") : t3(lang, `rank${rank.min}Sub`);
  const registered = isRegistered(profile);
  const videoLeft = rewardedRemaining(profile, todayKey());

  const share = () => setSheet(true);
  // Rematch share: the link now carries MY result as the new target.
  const shareText = resultShareText({ level, score, streak: bestStreak, dailyStreak: profile?.daily_streak || 0, won, roast, nickname: profile?.nickname || "", daily: isDaily ? dateKey : "" });
  const strip = rewards?.claimStrip || null;
  const stripName = strip
    ? strip.kind === "pass"
      ? t4(lang, "pass_tier", { n: strip.id })
      : (() => { const k = (strip.kind === "quest" ? "quest_" : "mission_") + strip.id; const v = t(lang, k); return v === k ? strip.id : v; })()
    : "";
  const claimStrip = async () => {
    if (!strip?.claimable || stripBusy || stripClaimed) return;
    setStripBusy(true);
    try {
      const res = strip.kind === "quest" ? await claimDailyQuest({ id: strip.id })
        : strip.kind === "mission" ? await claimMission({ id: strip.id })
        : await claimPassTier(strip.id);
      if (res?.ok) {
        setStripClaimed(true);
        toast.success(t4(lang, "strip_claimed", { coins: strip.coins }) + (strip.gems ? ` +${strip.gems} 💎` : ""));
      }
    } finally { setStripBusy(false); }
  };
  const beatVerdict = beatTarget ? (() => {
    const name = beatTarget.nick || "🎯";
    if (score > beatTarget.score) return { won: true, text: t4(lang, "end_beatWon", { name, n: (score - beatTarget.score).toLocaleString("en-US") }) };
    if (level > beatTarget.level) return { won: true, text: t4(lang, "end_beatWonLevel", { name, level }) };
    if (score === beatTarget.score && level >= beatTarget.level) return { won: false, text: t4(lang, "end_beatTie", { name }) };
    return { won: false, text: t4(lang, "end_beatLost", { name, n: (beatTarget.score - score + 1).toLocaleString("en-US") }) };
  })() : null;
  // Live reset countdown (minute precision, ticks while the player
  // lingers on the result screen instead of freezing at render time).
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const id = window.setInterval(() => setNow(Date.now()), 30000);
    return () => window.clearInterval(id);
  }, []);
  const { h: hoursLeft, m: minsLeft } = resetCountdown(now);
  const tomorrowReward = DAILY_REWARDS[(profile?.daily_streak || 0) % 7];
  const competitive = safeSessionGet("imp10_competitive") === "1";
  // One-more-run from the keyboard: R / Enter retries instantly, unless
  // a sheet/modal is open or the player is typing / using a shortcut.
  useEffect(() => {
    const onKey = (e) => {
      if (busy || sheet || cardOpen || videoOpen) return;
      if (e.metaKey || e.ctrlKey || e.altKey || e.repeat) return;
      const tag = e.target?.tagName;
      if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT"
        || e.target?.isContentEditable) return;
      if (e.key === "Enter" && (tag === "BUTTON" || tag === "A")) return;
      if (e.key === "r" || e.key === "R" || e.key === "Enter") {
        e.preventDefault();
        onPlayAgain?.();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [busy, sheet, cardOpen, videoOpen, onPlayAgain]);

  return (
    <div
      className={cn(
        "fixed inset-0 z-40 overflow-y-auto overscroll-contain backdrop-blur",
        won ? "bg-[#04100b]/97" : "bg-[#07050f]/97",
      )}
    >
      <div className="mx-auto w-full max-w-sm px-5 pb-28 pt-8 text-center">
        {won ? (
          <>
            <div className="animate-win-glow mx-auto text-6xl">👑</div>
            <p className="mt-2 text-xs font-bold uppercase tracking-[0.34em] text-amber-300">
              {t3(lang, "level10Destroyed")}
            </p>
            <h2 className="font-heading mt-2 text-[2.4rem] leading-[0.9] text-emerald-400 neon-text">
              {t3(lang, "youAre")}
              <span className="block text-white">{t3(lang, "theOnePercent")}</span>
            </h2>
            <p className="mt-2 text-sm text-white/75">
              {t3(lang, "onlyOneDid")}
            </p>
            <div className="mt-3 inline-flex items-center gap-1.5 rounded-full border border-amber-400/40 bg-amber-400/10 px-3 py-1.5 text-xs font-bold uppercase tracking-wider text-amber-300">
              <Crown className="h-3.5 w-3.5" /> {t3(lang, "crownUnlocked")}
            </div>
          </>
        ) : (
          <>
            <p className="text-xs font-bold uppercase tracking-[0.34em] text-white/70">
              {t3(lang, "runOver")}
            </p>
            <h2 className="font-heading mt-2 text-[2.2rem] leading-[0.92] text-rose-500 neon-text">
              {t3(lang, "youDied")}
              <span className="block text-[1.5rem] text-rose-200/90">{t3(lang, "atLevel").replace("{n}", level)}</span>
            </h2>
            {reason && (
              <div className="mt-3 rounded-xl border border-amber-400/40 bg-amber-400/[0.09] p-3 text-left">
                <p className="text-sm font-bold uppercase tracking-[0.2em] text-amber-300">
                  {t3(lang, "whyFailed")}
                </p>
                <p className="mt-1 break-words text-[13px] font-medium leading-snug text-white/90">
                  {reason}
                </p>
              </div>
            )}
            <div className="mt-3 rounded-2xl border border-rose-400/25 bg-rose-500/[0.08] p-4">
              <p className="break-words text-[15px] font-medium leading-snug text-white/90">
                “{roast}”
              </p>
            </div>
          </>
        )}

        <div className="mt-4 rounded-2xl border border-white/10 bg-white/[0.04] p-4">
          <p className={cn("font-heading text-lg", rank.color)}>{rankTitle}</p>
          <p className="mt-0.5 text-sm text-white/70">{rankSub}</p>

          {!newBest && prevBestScore > 0 && score > 0 && (
            <div className="mt-3">
              <div className="h-2.5 overflow-hidden rounded-full bg-white/10" role="progressbar" aria-label={t2(lang, "pctOfBest", { n: Math.round((score / prevBestScore) * 100) })} aria-valuenow={Math.min(100, Math.round((score / prevBestScore) * 100))} aria-valuemin={0} aria-valuemax={100}>
                <div className="h-full rounded-full bg-gradient-to-r from-cyan-400 to-emerald-400" style={{ width: `${Math.min(100, (score / prevBestScore) * 100)}%` }} />
              </div>
              <p className="mt-1 text-center text-xs font-bold text-white/75">{t2(lang, "pctOfBest", { n: Math.round((score / prevBestScore) * 100) })}</p>
            </div>
          )}
          {newBest && (
            <p className="animate-bounce-soft mt-3 rounded-full border border-amber-300/50 bg-amber-400/15 px-3 py-1.5 text-center font-heading text-base text-amber-300">
              {t2(lang, "newBest")}
            </p>
          )}
          <p className="mt-3 text-[11px] font-bold uppercase tracking-[0.2em] text-white/75">{t4(lang, "run_grid")}</p>
          <p className="mt-0.5 text-xl leading-none tracking-[0.18em]" dir="ltr" aria-hidden="true">{emojiGrid(level, won)}</p>
          {!won && prevBestScore > score && score > 0 && (
            <p className="mt-2 text-sm font-black text-amber-300">{t4(lang, "end_toBeatBest", { n: (prevBestScore - score + 1).toLocaleString("en-US") })}</p>
          )}
          {!won && level >= 7 && (
            <p className="mt-1 text-sm font-black text-emerald-300">{t4(lang, "end_levelsLeft", { n: 11 - level })}</p>
          )}
          <div className="mt-3 grid grid-cols-3 gap-2 border-t border-white/10 pt-3">
            <Mini label={t3(lang, "score")} value={Number(score || 0).toLocaleString("en-US")} accent="text-emerald-300" />
            <Mini label={t3(lang, "time")} value={formatDuration(durationMs)} />
            <Mini label={t3(lang, "streak")} value={`×${bestStreak || 0}`} />
          </div>
        </div>

        {beatVerdict && (
          <p role="status" className={cn("mt-3 rounded-2xl border-2 px-3 py-2.5 text-base font-black leading-snug",
            beatVerdict.won ? "border-emerald-300/60 bg-emerald-400/15 text-emerald-100" : "border-amber-300/50 bg-amber-400/10 text-amber-100")}>
            {beatVerdict.text}
          </p>
        )}

        {!won && !competitive && (
          <div className="mt-3">
            <ResultStats
              level={level}
              score={score}
              coins={rewards?.coins || 0}
              bestLevel={profile?.best_level || 0}
            />
          </div>
        )}

        {rewards && (
          <div className="mt-3 flex flex-wrap items-center justify-center gap-1.5">
            {rewards.coins > 0 && <Chip tone="amber">+{rewards.coins} 🪙</Chip>}
            {rewards.gems > 0 && <Chip tone="cyan">+{rewards.gems} 💎</Chip>}
            {rewards.xp > 0 && <Chip tone="cyan">+{rewards.xp} ⭐ XP</Chip>}
            {rewards.trophies !== 0 && rewards.trophies != null && <Chip tone="amber">{rewards.trophies > 0 ? "+" : ""}{rewards.trophies} 🏆{rewards.rankUp ? " 🎉" : ""}</Chip>}
            {rewards.dailyClaim && <Chip tone="amber">🔥 {rewards.dailyClaim.streak} · +{rewards.dailyClaim.coins} 🪙</Chip>}
            {rewards.eventPrize && (
              <Chip tone="fuchsia">👑 {tEvent(lang, "winToast", { coins: rewards.eventPrize.coins.toLocaleString("en-US"), gems: rewards.eventPrize.gems })}</Chip>
            )}
            {rewards.unlocked?.map((a) => (
              <Chip key={a.id} tone="fuchsia">
                🏅 {t2(lang, "ach_" + a.id + "_title")}
              </Chip>
            ))}
          </div>
        )}

        <div className="mt-4 text-left">
          <Mascot mood={won ? "win" : "fail"} />
        </div>

        {firstRun && (
          <p role="status" className="animate-result-pop mt-4 rounded-2xl border-2 border-emerald-300/60 bg-emerald-400/15 px-3 py-3 text-base font-black leading-snug text-emerald-100">
            {won ? fr(lang, "endGoalWon") : fr(lang, "endGoal", { n: level })}
          </p>
        )}

        <div className="mt-4 grid gap-2.5">
          {/* v42: exactly ONE restart button — the sticky bar below, always
              visible without scrolling. (There used to be a second hero
              button here too; owner asked why twice.) */}
          {strip && (
            <div className="rounded-2xl border-2 border-amber-300/50 bg-amber-400/[0.09] p-3 text-left">
              {strip.claimable ? (
                <div className="flex items-center gap-2">
                  <p className="min-w-0 flex-1 text-sm font-black leading-snug text-amber-100">
                    {stripClaimed
                      ? `✅ ${stripName}`
                      : t4(lang, "strip_done", { name: stripName, coins: strip.coins }) + (strip.gems ? ` +${strip.gems} 💎` : "")}
                  </p>
                  <button onClick={claimStrip} disabled={stripBusy || stripClaimed}
                    className="btn-3d btn-gold shrink-0 px-4 py-2 text-sm disabled:opacity-45">
                    {stripClaimed ? t(lang, "doneBtn") : t(lang, "claimBtn").toUpperCase()}
                  </button>
                </div>
              ) : (
                <>
                  <p className="text-sm font-black leading-snug text-amber-100">
                    {strip.kind === "quest" && strip.metric === "runs" && strip.target - strip.progress === 1
                      ? t4(lang, "strip_oneRun", { name: stripName, coins: strip.coins })
                      : t4(lang, "strip_near", { name: stripName, progress: Math.min(strip.progress, strip.target).toLocaleString("en-US"), target: strip.target.toLocaleString("en-US"), coins: strip.coins }) + (strip.gems ? ` +${strip.gems} 💎` : "")}
                  </p>
                  <div className="mt-2 h-2.5 overflow-hidden rounded-full bg-white/10" role="progressbar" aria-label={stripName}
                    aria-valuenow={Math.min(100, Math.round((strip.progress / strip.target) * 100))} aria-valuemin={0} aria-valuemax={100}>
                    <div className="h-full rounded-full bg-gradient-to-r from-amber-400 to-emerald-400"
                      style={{ width: `${Math.min(100, (strip.progress / strip.target) * 100)}%` }} />
                  </div>
                </>
              )}
            </div>
          )}
          {!IS_PORTAL && (
            <NeonButton onClick={share} className="w-full">
              <Share2 className="h-5 w-5" />
              {won ? t3(lang, "shareCrown") : t3(lang, "shareThisResult")}
            </NeonButton>
          )}

          {!won && !competitive && (
            <div className="rounded-2xl border border-white/10 bg-white/[0.035] p-3 text-left">
              <p className="text-sm font-bold uppercase tracking-[0.2em] text-white/70">
                {t3(lang, "optionalRevives")}
              </p>
              {!IS_PORTAL && (
              <button
                onClick={() => setVideoOpen(true)}
                disabled={busy || videoLeft <= 0}
                className="mt-2 flex h-11 w-full items-center justify-center gap-2 rounded-xl border border-emerald-400/40 bg-emerald-400/10 text-sm font-bold uppercase tracking-wider text-emerald-300 active:scale-95 disabled:opacity-40"
              >
                <Play className="h-4 w-4" />
                {videoLeft > 0 ? t3(lang, "watchVideo").replace("{n}", videoLeft) : t3(lang, "videoUsedUp")}
              </button>
              )}
              {reviveAvailable && (
                <button
                  onClick={onRevive}
                  disabled={busy}
                  className="mt-2 flex h-11 w-full items-center justify-center gap-2 rounded-xl border border-rose-400/50 bg-rose-500/15 text-sm font-bold uppercase tracking-wider text-rose-200 active:scale-95 disabled:opacity-40"
                >
                  <Heart className="h-4 w-4" /> {t3(lang, "reviveExtraLife")}
                </button>
              )}
              <p className="mt-2 text-center text-xs text-white/70">
                {t3(lang, "orRetry")}
              </p>
            </div>
          )}

          {!IS_PORTAL && (
            <NeonButton onClick={() => setCardOpen(true)} variant="ghost" className="w-full">
              <Sparkles className="h-4 w-4" /> {t3(lang, "shareCardImage")}
            </NeonButton>
          )}

          <div className="grid grid-cols-2 gap-2.5">
            <Link to={IS_PORTAL ? "/map" : "/tournament"} className="btn-3d btn-gold flex h-12 w-full text-lg">{IS_PORTAL ? t(lang, "map") : t3(lang, "playTournament")}</Link>
            <NeonButton as={Link} to="/leaderboard" variant="ghost" className="w-full">
              <Trophy className="h-4 w-4" /> {t3(lang, "ranks")}
            </NeonButton>
            <NeonButton as={Link} to="/" variant="ghost" className="w-full">
              {t3(lang, "home")}
            </NeonButton>
            {!isDaily && (
              <Link
                to="/play"
                search={{ nick: profile?.nickname || "", daily: todayKey(), bot: "", map: 0 }}
                className="btn-3d btn-green flex h-12 w-full text-lg"
              >
                🔥 {t4(lang, profile?.daily_run_date === todayKey() ? "dc_again" : "dc_play")}
              </Link>
            )}
          </div>
        </div>

        <p className="mt-4 rounded-2xl border border-amber-400/30 bg-amber-400/[0.08] px-3 py-2.5 text-sm font-black text-amber-200">
          {rewards?.dailyClaim
            ? t4(lang, "streak_claimedTomorrow", { n: rewards.dailyClaim.streak, coins: rewards.dailyClaim.coins, tomorrow: rewards.dailyClaim.tomorrow?.coins || tomorrowReward.coins, h: hoursLeft, m: minsLeft })
            : profile?.last_daily_claim === todayKey() && (profile?.daily_streak || 0) > 0
              ? t4(lang, "streak_tomorrowOnly", { n: profile.daily_streak, tomorrow: tomorrowReward.coins, h: hoursLeft, m: minsLeft })
              : (profile?.daily_streak || 0) > 0
                ? t4(lang, "end_keepStreak", { n: profile.daily_streak })
                : t4(lang, "end_tomorrow")}
        </p>

        {!registered && (
          <div className="mt-4">
            <RegisterPrompt
              context={
                won ? t3(lang, "registerWon") : t3(lang, "registerLost")
              }
            />
          </div>
        )}

        <p className="mt-4 flex items-center justify-center gap-1 text-xs text-white/70">
          <Timer className="h-3 w-3" />
          {won ? t3(lang, "savedWon") : t3(lang, "savedLost")}
          {registered ? t3(lang, "andTournament") : "."}
        </p>
      </div>

      {/* sticky one-more-run: THE restart button (only one on this screen), so
          the retry urge never needs a scroll. Starts a fresh run at
          Level 1 via onPlayAgain. */}
      <div className="fixed inset-x-0 bottom-0 z-10 border-t border-white/15 bg-black/70 px-4 pb-[max(0.75rem,env(safe-area-inset-bottom))] pt-3 backdrop-blur">
        <div className="mx-auto flex w-full max-w-sm gap-2.5">
          <NeonButton onClick={onPlayAgain} variant={won ? "accent" : "danger"} size="lg" className="min-w-0 flex-1 whitespace-nowrap px-4 text-lg sm:text-xl">
            <RotateCcw className="h-5 w-5" /> {won ? t3(lang, "playAgain") : t4(lang, "end_oneMore")}
          </NeonButton>
          {!IS_PORTAL && (
          <button onClick={share} aria-label={t3(lang, "shareThisResult")}
            className="grid w-14 shrink-0 place-items-center rounded-2xl border border-white/25 bg-white/[0.08] text-white active:scale-95">
            <Share2 className="h-6 w-6" />
          </button>
          )}
        </div>
        <p className="mt-1.5 hidden text-center text-[11px] font-bold text-white/60 [@media(hover:hover)_and_(pointer:fine)]:block">
          {t4(lang, "end_retryKey")}
        </p>
      </div>
      <ShareSheet open={sheet} onClose={() => setSheet(false)} text={shareText} url={inviteUrl(profile?.nickname || "", { score, level, daily: isDaily ? dateKey : "" })} />
      <ShareCard
        open={cardOpen}
        onClose={() => setCardOpen(false)}
        data={{
          nickname: profile?.nickname || "",
          level,
          score,
          rank: rankTitle,
          streak: bestStreak,
          dailyStreak: profile?.daily_streak || 0,
          daily: isDaily ? dateKey : "",
          won,
        }}
      />

      <RewardedHeartModal
        open={videoOpen}
        onClose={() => setVideoOpen(false)}
        remaining={videoLeft}
        onComplete={async () => {
          const res = await onReviveVideo();
          return Boolean(res?.ok);
        }}
      />
    </div>
  );
}

function Mini({ label, value, accent = "text-white" }) {
  return (
    <div>
      <p className={cn("font-heading text-base leading-none tabular-nums", accent)}>{value}</p>
      <p className="mt-1 text-sm uppercase tracking-[0.14em] text-white/70">{label}</p>
    </div>
  );
}

function Chip({ children, tone }) {
  return (
    <span
      className={cn(
        "rounded-full border px-2.5 py-1 text-xs font-bold uppercase tracking-wider",
        tone === "amber" && "border-amber-400/40 bg-amber-400/10 text-amber-300",
        tone === "cyan" && "border-cyan-400/40 bg-cyan-400/10 text-cyan-300",
        tone === "fuchsia" && "border-fuchsia-400/40 bg-fuchsia-400/10 text-fuchsia-300",
      )}
    >
      {children}
    </span>
  );
}

export default EndScreen;