import { useState } from "react";
import { Link } from "@tanstack/react-router";
import {
  Check,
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
import { todayKey } from "@/lib/gameLogic";
import { rewardedRemaining } from "@/lib/rewardedAds";
import { formatDuration, resultShareText, shareResult } from "@/lib/share";
import { isRegistered } from "@/lib/discount";
import { cn } from "@/lib/utils";

const BOSS_VICTIM = {
  title: "Boss Victim",
  sub: "You reached the boss. The boss reached back.",
  color: "text-rose-300",
};

export function EndScreen({
  level,
  score,
  bestStreak,
  durationMs = 0,
  won,
  rewards,
  profile,
  roast,
  reason,
  onReviveVideo,
  onRevive,
  reviveAvailable,
  onPlayAgain,
  busy,
}) {
  const [cardOpen, setCardOpen] = useState(false);
  const [videoOpen, setVideoOpen] = useState(false);
  const [shareState, setShareState] = useState("");

  const rank = won ? RANKS[0] : level >= 10 ? BOSS_VICTIM : rankFor(level);
  const registered = isRegistered(profile);
  const videoLeft = rewardedRemaining(profile, todayKey());

  const share = async () => {
    const res = await shareResult(
      resultShareText({
        level,
        score,
        streak: bestStreak,
        dailyStreak: profile?.daily_streak || 0,
        won,
        roast,
      }),
    );
    if (res.method === "native") return;
    setShareState(res.ok ? "Copied!" : "Copy failed");
    window.setTimeout(() => setShareState(""), 2200);
  };

  return (
    <div
      className={cn(
        "fixed inset-0 z-40 overflow-y-auto overscroll-contain backdrop-blur",
        won ? "bg-[#04100b]/97" : "bg-[#07050f]/97",
      )}
    >
      <div className="mx-auto w-full max-w-sm px-5 py-8 text-center">
        {won ? (
          <>
            <div className="animate-win-glow mx-auto text-6xl">👑</div>
            <p className="mt-2 text-xs font-bold uppercase tracking-[0.34em] text-amber-300">
              Level 10 destroyed
            </p>
            <h2 className="font-heading mt-2 text-[2.4rem] leading-[0.9] text-emerald-400 neon-text">
              YOU ARE
              <span className="block text-white">THE 1%</span>
            </h2>
            <p className="mt-2 text-sm text-white/55">
              Only 1% beat Level 10. You just did.
            </p>
            <div className="mt-3 inline-flex items-center gap-1.5 rounded-full border border-amber-400/40 bg-amber-400/10 px-3 py-1.5 text-xs font-bold uppercase tracking-wider text-amber-300">
              <Crown className="h-3.5 w-3.5" /> Crown of the 1% frame unlocked
            </div>
          </>
        ) : (
          <>
            <p className="text-xs font-bold uppercase tracking-[0.34em] text-white/35">
              Run over
            </p>
            <h2 className="font-heading mt-2 text-[2.2rem] leading-[0.92] text-rose-500 neon-text">
              YOU DIED
              <span className="block text-[1.5rem] text-rose-200/90">AT LEVEL {level}</span>
            </h2>
            {reason && (
              <div className="mt-3 rounded-xl border border-amber-400/40 bg-amber-400/[0.09] p-3 text-left">
                <p className="text-sm font-bold uppercase tracking-[0.2em] text-amber-300">
                  Why you failed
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
          <p className={cn("font-heading text-lg", rank.color)}>{rank.title}</p>
          <p className="mt-0.5 text-sm text-white/45">{rank.sub}</p>

          <div className="mt-3 grid grid-cols-3 gap-2 border-t border-white/10 pt-3">
            <Mini label="Score" value={Number(score || 0).toLocaleString("en-US")} accent="text-emerald-300" />
            <Mini label="Time" value={formatDuration(durationMs)} />
            <Mini label="Streak" value={`×${bestStreak || 0}`} />
          </div>
        </div>

        {!won && (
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
            {rewards.unlocked?.map((a) => (
              <Chip key={a.id} tone="fuchsia">
                🏅 {a.title}
              </Chip>
            ))}
          </div>
        )}

        <div className="mt-4 text-left">
          <Mascot mood={won ? "win" : "fail"} />
        </div>

        <div className="mt-4 grid gap-2.5">
          <NeonButton onClick={share} size="lg" className="w-full">
            {shareState ? <Check className="h-5 w-5" /> : <Share2 className="h-5 w-5" />}
            {shareState || (won ? "SHARE MY CROWN" : "SHARE THIS RESULT")}
          </NeonButton>

          {!won && (
            <NeonButton onClick={onPlayAgain} variant="danger" className="w-full">
              <RotateCcw className="h-4 w-4" /> RETRY FROM LEVEL 1
            </NeonButton>
          )}
          {won && (
            <NeonButton onClick={onPlayAgain} variant="accent" className="w-full">
              <RotateCcw className="h-4 w-4" /> PLAY AGAIN
            </NeonButton>
          )}

          {!won && (
            <div className="rounded-2xl border border-white/10 bg-white/[0.035] p-3 text-left">
              <p className="text-sm font-bold uppercase tracking-[0.2em] text-white/35">
                Optional revives — never required
              </p>
              <button
                onClick={() => setVideoOpen(true)}
                disabled={busy || videoLeft <= 0}
                className="mt-2 flex h-11 w-full items-center justify-center gap-2 rounded-xl border border-emerald-400/40 bg-emerald-400/10 text-sm font-bold uppercase tracking-wider text-emerald-300 active:scale-95 disabled:opacity-40"
              >
                <Play className="h-4 w-4" />
                {videoLeft > 0 ? `Watch video · +1 ❤️ (${videoLeft}/5)` : "Video revive used up today"}
              </button>
              {reviveAvailable && (
                <button
                  onClick={onRevive}
                  disabled={busy}
                  className="mt-2 flex h-11 w-full items-center justify-center gap-2 rounded-xl border border-rose-400/50 bg-rose-500/15 text-sm font-bold uppercase tracking-wider text-rose-200 active:scale-95 disabled:opacity-40"
                >
                  <Heart className="h-4 w-4" /> Revive · use Extra Life
                </button>
              )}
              <p className="mt-2 text-center text-xs text-white/30">
                Or just hit retry — every run is free and unlimited.
              </p>
            </div>
          )}

          <NeonButton onClick={() => setCardOpen(true)} variant="ghost" className="w-full">
            <Sparkles className="h-4 w-4" /> Share card image
          </NeonButton>

          <div className="grid grid-cols-2 gap-2.5">
            <Link to="/tournament" className="btn-3d btn-gold flex h-12 w-full text-lg">🏆 PLAY A TOURNAMENT vs REAL PLAYERS</Link>
            <NeonButton as={Link} to="/leaderboard" variant="ghost" className="w-full">
              <Trophy className="h-4 w-4" /> Ranks
            </NeonButton>
            <NeonButton as={Link} to="/" variant="ghost" className="w-full">
              Home
            </NeonButton>
          </div>
        </div>

        {!registered && (
          <div className="mt-4">
            <RegisterPrompt
              context={
                won
                  ? "Save this crown to your account, enter the tournament and win prizes."
                  : "Keep your progress, enter the weekly tournament and win prizes."
              }
            />
          </div>
        )}

        <p className="mt-4 flex items-center justify-center gap-1 text-xs text-white/30">
          <Timer className="h-3 w-3" />
          {won ? "Result saved to the leaderboard" : "Saved to the leaderboard"}
          {registered ? " and this week's tournament." : "."}
        </p>
      </div>

      <ShareCard
        open={cardOpen}
        onClose={() => setCardOpen(false)}
        data={{
          nickname: profile?.nickname || "Player",
          level,
          score,
          rank: rank.title,
          streak: bestStreak,
          dailyStreak: profile?.daily_streak || 0,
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
      <p className="mt-1 text-sm uppercase tracking-[0.14em] text-white/30">{label}</p>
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