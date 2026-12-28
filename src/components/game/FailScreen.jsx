import { useState } from "react";
import { Heart, RotateCcw, Share2, ShieldCheck, SkipForward, Zap } from "lucide-react";
import { NeonButton } from "@/components/game/NeonButton";
import { ResultStats } from "@/components/game/ResultStats";
import { emojiGrid, inviteUrl, resultShareText } from "@/lib/share";
import { ShareSheet } from "@/components/game/ShareSheet";
import { cn } from "@/lib/utils";
import { t, useLang } from "@/lib/i18n";
import { t3 } from "@/lib/i18n3";
import { t4 } from "@/lib/i18n4";
import { fr } from "@/lib/firstRun";
import { IS_PORTAL } from "@/lib/portal";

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
  freeSkips = 0,
  busy,
  profile,
  firstRun = false,
  isDaily = false,
  dateKey = "",
}) {
  const lang = useLang();
  const [sheet, setSheet] = useState(false);

  const shareRoast = () => setSheet(true);
  const shareText = resultShareText({ level, score, streak: 0, dailyStreak: 0, roast, nickname: profile?.nickname || "", daily: isDaily ? dateKey : "" });

  return (
    <div className="fixed inset-0 z-40 overflow-y-auto overscroll-contain bg-[#160409]/96 backdrop-blur">
      <div className="pointer-events-none fixed inset-0 animate-fail-flash bg-rose-600/25" />

      <div className="relative mx-auto flex min-h-full w-full max-w-md sm:max-w-lg flex-col justify-center px-5 py-8 text-center">
        <p className="text-xs font-bold uppercase tracking-[0.34em] text-rose-300">
          {t3(lang, "trapTriggered")}
        </p>
        <h2 className="font-heading mt-2 animate-shake text-[2.35rem] leading-[0.92] text-rose-500 neon-text">
          {t3(lang, "youDied")}
          <span className="block text-[1.6rem] text-rose-200/90">{t3(lang, "atLevel").replace("{n}", level)}</span>
        </h2>

        {shielded && (
          <p className="mx-auto mt-3 inline-flex items-center gap-1.5 rounded-full border border-cyan-400/40 bg-cyan-400/10 px-3 py-1 text-xs font-bold uppercase tracking-wider text-cyan-300">
            <ShieldCheck className="h-3.5 w-3.5" /> {t3(lang, "shieldAbsorbed")}
          </p>
        )}

        {level >= 8 && <p className="mt-3 text-lg font-bold text-emerald-300">{10 - level === 1 ? t3(lang, "soClose1") : t3(lang, "soCloseN").replace("{n}", 10 - level)}</p>}
        {bestLevel > 0 && level > bestLevel && <p className="mt-1 text-base font-bold text-amber-300">{t3(lang, "newBest")}</p>}
        {reason && (
          <div className="mt-4 rounded-xl border border-amber-400/40 bg-amber-400/[0.09] p-3 text-left">
            <p className="text-sm font-bold uppercase tracking-[0.2em] text-amber-300">
              {t3(lang, "whyFailed")}
            </p>
            <p className="mt-1 break-words text-[13px] font-medium leading-snug text-white/90">
              {reason}
            </p>
          </div>
        )}

        <div className="mt-3 rounded-2xl border border-rose-400/25 bg-rose-500/[0.08] p-4">
          <p className="break-words text-[15px] font-medium leading-snug text-white/90">“{roast}”</p>
        </div>

        <p className="mt-3 text-[11px] font-bold uppercase tracking-[0.2em] text-white/75">{t4(lang, "run_grid")}</p>
        <p className="mt-0.5 text-xl leading-none tracking-[0.18em]" dir="ltr" aria-hidden="true">{emojiGrid(level, false)}</p>

        <div className="mt-4 flex items-center justify-center gap-1.5">
          {Array.from({ length: Math.max(maxHearts, 3) }).map((_, i) => (
            <Heart
              key={i}
              className={cn(
                "h-6 w-6 transition-all",
                i < lives
                  ? "animate-heart-pop fill-rose-500 text-rose-500"
                  : "scale-90 text-white/40",
              )}
            />
          ))}
        </div>
        <p className="mt-1 text-xs uppercase tracking-[0.2em] text-white/70">
          {lives === 1 ? t3(lang, "heartsLeft1") : t3(lang, "heartsLeftN").replace("{n}", lives)}
        </p>

        <NeonButton onClick={onRetry} variant="danger" size="lg" className="mt-5 w-full">
          <RotateCcw className="h-5 w-5" /> {t3(lang, "retryLevel").replace("{n}", level)}
        </NeonButton>
        <p className="mt-1.5 flex items-center justify-center gap-1 text-sm font-bold uppercase tracking-[0.16em] text-emerald-300/70">
          <Zap className="h-3 w-3" /> {t3(lang, "instantFree")}
        </p>

        <div className="mt-4">
          <ResultStats level={level} score={score} coins={runCoins} bestLevel={bestLevel} />
        </div>

        {firstRun && (
          <p role="status" className="mt-4 rounded-2xl border border-emerald-400/40 bg-emerald-400/10 px-3 py-2.5 text-sm font-black leading-snug text-emerald-200">
            {fr(lang, "failGoal", { n: level })}
          </p>
        )}
        {!IS_PORTAL && (
        <button
          onClick={shareRoast}
          className="mt-3 flex h-11 w-full items-center justify-center gap-2 rounded-xl border border-white/15 bg-white/[0.06] text-sm font-bold uppercase tracking-wider text-white active:scale-95"
        >
          <Share2 className="h-4 w-4" /> {t3(lang, "shareRoast")}
        </button>
        )}

        <div className="mt-3 rounded-xl border border-white/10 bg-white/[0.04] p-3">
          {level >= 10 ? (
            <p className="text-sm font-bold uppercase tracking-wider text-rose-300/70">
              {t3(lang, "bossNoSkip")}
            </p>
          ) : (
            <>
              <button
                onClick={onSkip}
                disabled={!canSkip || busy}
                className={cn(
                  "flex h-11 w-full items-center justify-center gap-2 rounded-lg text-sm font-bold uppercase tracking-wider transition-all active:scale-95",
                  canSkip && !busy
                    ? "border border-amber-400/50 bg-amber-400/10 text-amber-300"
                    : "border border-white/10 bg-white/5 text-white/55",
                )}
              >
                <SkipForward className="h-4 w-4" />
                {t3(lang, "skipLevel")} · {freeSkips > 0 ? t(lang, "freeBadge") : skipTokens > 0 ? t3(lang, "oneToken") : `${skipPrice.toLocaleString("en-US")} 🪙`}
              </button>
              <p className="mt-1.5 text-xs text-white/70">
                {skipsLeft === 1 ? t3(lang, "skipsLeft1") : t3(lang, "skipsLeftN").replace("{n}", skipsLeft)}
              </p>
            </>
          )}
        </div>
      </div>
      <ShareSheet open={sheet} onClose={() => setSheet(false)} text={shareText} url={inviteUrl(profile?.nickname || "", { score, level, daily: isDaily ? dateKey : "" })} />
    </div>
  );
}

export default FailScreen;