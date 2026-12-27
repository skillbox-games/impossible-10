import { Heart } from "lucide-react";
import { CountUp } from "./CountUp";
import { LEVEL_META } from "@/lib/gameData";
import { cn } from "@/lib/utils";
import { useLang } from "@/lib/i18n";
import { t3 } from "@/lib/i18n3";
import { t4 } from "@/lib/i18n4";
import { slotGame } from "@/lib/mapTwists";
import { t5 } from "@/lib/i18n5";
import { t6 } from "@/lib/i18n6";

export function HUD({ level, map = 1, lives, score, streak, daily, runCoins, maxLives = 3, bestLevel = 0, beatTarget = null }) {
  const lang = useLang();
  const meta = LEVEL_META[Math.min(level, 10) - 1];
  const heartSlots = Math.max(maxLives, lives, 3);
  return (
    <div className="w-full">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-0.5" role="img" aria-label={t4(lang, "a11y_lives", { n: lives })}>
          {Array.from({ length: heartSlots }).map((_, i) => (
            <Heart
              key={i}
              className={cn(
                "h-4 w-4 transition-all duration-300",
                i < lives
                  ? "fill-rose-500 text-rose-500 drop-shadow-[0_0_8px_rgba(255,59,92,0.7)]"
                  : "scale-90 text-white/40",
              )}
            />
          ))}
        </div>

        <div className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-[0.16em]">
          {daily && (
            <span className="rounded-full bg-fuchsia-700 px-2 py-0.5 text-white">
              {t3(lang, "daily")}
            </span>
          )}
          {streak > 1 && (
            <span className="animate-tick-in rounded-full bg-amber-400 px-2 py-0.5 text-amber-950">
              ×{streak}
            </span>
          )}
          {bestLevel > 1 && level === bestLevel && (
            <span className="animate-tick-in rounded-full bg-rose-600 px-2 py-0.5 text-white">{t4(lang, "hud_bestChase", { n: bestLevel })}</span>
          )}
          {beatTarget && (
            <span className={`animate-tick-in max-w-[11rem] truncate rounded-full px-2 py-0.5 text-white ${score > beatTarget.score ? "bg-emerald-600" : "bg-cyan-700"}`}>
              {score > beatTarget.score
                ? t4(lang, "hud_beatAhead", { name: beatTarget.nick || "🎯" })
                : t4(lang, "hud_beatChase", { name: beatTarget.nick || "🎯", score: Number(score || 0).toLocaleString("en-US"), target: Number(beatTarget.score || 0).toLocaleString("en-US") })}
            </span>
          )}
          <span className="rounded-full bg-black/25 px-2 py-0.5 text-white">{t3(lang, "lvl")} {level}/10</span>
        </div>

        <div className="text-right">
          <p className="font-heading text-lg leading-none text-emerald-300 tabular-nums">
            <CountUp value={score} />
          </p>
          <p className="text-sm font-bold uppercase tracking-[0.2em] text-white/90">
            {runCoins > 0 ? `+${runCoins} 🪙` : t3(lang, "score")}
          </p>
        </div>
      </div>

      <div role="progressbar" aria-valuemin={0} aria-valuemax={10} aria-valuenow={level} aria-label={`${t3(lang, "lvl")} ${level}/10`} className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-black/35 ring-1 ring-white/30">
        <div
          className="h-full rounded-full bg-gradient-to-r from-emerald-400 to-cyan-300 transition-all duration-500"
          style={{ width: `${(level / 10) * 100}%` }}
        />
      </div>
      <p className="hud-name mt-1 truncate text-center text-xs font-black uppercase leading-tight tracking-[0.24em] text-white text-outline-sm">
        {(() => { const slot = slotGame(map, level); const pre = { tapOrder: "tapOrder", patternEcho: "pattern", arrowRush: "arrow" }[slot];
          return slot ? (pre ? t5(lang, `${pre}Name`) : t6(lang, `${slot}Name`)) : meta ? t3(lang, `levelName${meta.n}`) : ""; })()}
      </p>
    </div>
  );
}

export default HUD;