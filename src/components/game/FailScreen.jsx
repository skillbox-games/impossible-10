import { useState } from "react";
import { Heart, RotateCcw, Share2, ShieldCheck, SkipForward, Zap } from "lucide-react";
import { NeonButton } from "@/components/game/NeonButton";
import { ResultStats } from "@/components/game/ResultStats";
import { resultShareText, shareResult } from "@/lib/share";
import { cn } from "@/lib/utils";

export function FailScreen({
  level,
  lives,
  maxHearts = 3,
  roast,
  reason,
  score = 0,
  runCoins = 0,
  bestLevel = 0,
  shielded,
  onRetry,
  onSkip,
  skipPrice,
  canSkip,
  skipsLeft,
  skipTokens,
  busy,
}) {
  const [shareState, setShareState] = useState("");

  const shareRoast = async () => {
    const res = await shareResult(
      resultShareText({ level, score, streak: 0, dailyStreak: 0, roast }),
    );
    setShareState(res.ok ? (res.method === "native" ? "Shared!" : "Copied!") : "Copy failed");
    window.setTimeout(() => setShareState(""), 2200);
  };

  return (
    <div className="fixed inset-0 z-40 overflow-y-auto overscroll-contain bg-[#160409]/96 backdrop-blur">
      <div className="pointer-events-none fixed inset-0 animate-fail-flash bg-rose-600/25" />

      <div className="relative mx-auto flex min-h-full w-full max-w-md sm:max-w-lg flex-col justify-center px-5 py-8 text-center">
        <p className="text-xs font-bold uppercase tracking-[0.34em] text-rose-400/70">
          Trap triggered
        </p>
        <h2 className="font-heading mt-2 animate-shake text-[2.35rem] leading-[0.92] text-rose-500 neon-text">
          YOU DIED
          <span className="block text-[1.6rem] text-rose-200/90">AT LEVEL {level}</span>
        </h2>

        {shielded && (
          <p className="mx-auto mt-3 inline-flex items-center gap-1.5 rounded-full border border-cyan-400/40 bg-cyan-400/10 px-3 py-1 text-xs font-bold uppercase tracking-wider text-cyan-300">
            <ShieldCheck className="h-3.5 w-3.5" /> Shield absorbed it — no heart lost
          </p>
        )}

        {level >= 8 && <p className="mt-3 text-lg font-bold text-emerald-300">SO CLOSE! {10 - level} level{10 - level === 1 ? "" : "s"} from beating this map. One more run? 🔥</p>}
        {bestLevel > 0 && level >= bestLevel && <p className="mt-1 text-base font-bold text-amber-300">🏆 New personal best territory!</p>}
        {reason && (
          <div className="mt-4 rounded-xl border border-amber-400/40 bg-amber-400/[0.09] p-3 text-left">
            <p className="text-sm font-bold uppercase tracking-[0.2em] text-amber-300">
              Why you failed
            </p>
            <p className="mt-1 break-words text-[13px] font-medium leading-snug text-white/90">
              {reason}
            </p>
          </div>
        )}

        <div className="mt-3 rounded-2xl border border-rose-400/25 bg-rose-500/[0.08] p-4">
          <p className="break-words text-[15px] font-medium leading-snug text-white/90">“{roast}”</p>
        </div>

        <div className="mt-4 flex items-center justify-center gap-1.5">
          {Array.from({ length: Math.max(maxHearts, 3) }).map((_, i) => (
            <Heart
              key={i}
              className={cn(
                "h-6 w-6 transition-all",
                i < lives
                  ? "animate-heart-pop fill-rose-500 text-rose-500"
                  : "scale-90 text-white/15",
              )}
            />
          ))}
        </div>
        <p className="mt-1 text-xs uppercase tracking-[0.2em] text-white/35">
          {lives} {lives === 1 ? "heart" : "hearts"} left in this run
        </p>

        <div className="mt-4">
          <ResultStats level={level} score={score} coins={runCoins} bestLevel={bestLevel} />
        </div>

        <NeonButton onClick={onRetry} variant="danger" size="lg" className="mt-5 w-full">
          <RotateCcw className="h-5 w-5" /> RETRY LEVEL {level}
        </NeonButton>
        <p className="mt-1.5 flex items-center justify-center gap-1 text-sm font-bold uppercase tracking-[0.16em] text-emerald-300/70">
          <Zap className="h-3 w-3" /> Instant · free · unlimited retries
        </p>

        <button
          onClick={shareRoast}
          className="mt-3 flex h-10 w-full items-center justify-center gap-2 rounded-xl border border-white/15 bg-white/[0.06] text-sm font-bold uppercase tracking-wider text-white active:scale-95"
        >
          <Share2 className="h-4 w-4" /> {shareState || "Share this roast"}
        </button>

        <div className="mt-3 rounded-xl border border-white/10 bg-white/[0.04] p-3">
          {level >= 10 ? (
            <p className="text-sm font-bold uppercase tracking-wider text-rose-300/70">
              The Final Boss can never be skipped
            </p>
          ) : (
            <>
              <button
                onClick={onSkip}
                disabled={!canSkip || busy}
                className={cn(
                  "flex h-10 w-full items-center justify-center gap-2 rounded-lg text-sm font-bold uppercase tracking-wider transition-all active:scale-95",
                  canSkip && !busy
                    ? "border border-amber-400/50 bg-amber-400/10 text-amber-300"
                    : "border border-white/10 bg-white/5 text-white/25",
                )}
              >
                <SkipForward className="h-4 w-4" />
                Skip level · {skipTokens > 0 ? "1 token" : `${skipPrice} 🪙`}
              </button>
              <p className="mt-1.5 text-xs text-white/30">
                {skipsLeft} {skipsLeft === 1 ? "skip" : "skips"} left this run · 0 points, streak
                resets
              </p>
            </>
          )}
        </div>
      </div>
    </div>
  );
}

export default FailScreen;