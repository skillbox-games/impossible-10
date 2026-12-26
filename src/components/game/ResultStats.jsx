import { CountUp } from "@/components/game/CountUp";
import { cn } from "@/lib/utils";
import { useLang } from "@/lib/i18n";
import { t3 } from "@/lib/i18n3";

/** Shared run summary: score, coins, best level and the progress bar to Level 10. */
export function ResultStats({ level, score, coins = 0, bestLevel = 0, tone = "rose" }) {
  const lang = useLang();
  const pct = Math.min(100, Math.max(0, ((level || 0) / 10) * 100));
  return (
    <div className="w-full">
      <div className="grid grid-cols-3 gap-2">
        <Cell label={t3(lang, "level")} value={level || 0} suffix="/10" />
        <Cell
          label={t3(lang, "score")}
          value={score || 0}
          accent={tone === "emerald" ? "text-emerald-300" : "text-white"}
        />
        <Cell label={t3(lang, "coins")} value={coins || 0} accent="text-amber-300" prefix="+" />
      </div>

      <div className="mt-3">
        <div className="h-2 w-full overflow-hidden rounded-full bg-white/10">
          <div
            className={cn(
              "h-full rounded-full transition-[width] duration-700 ease-out",
              tone === "emerald"
                ? "bg-gradient-to-r from-emerald-400 to-cyan-300"
                : "bg-gradient-to-r from-rose-500 to-fuchsia-400",
            )}
            style={{ width: `${pct}%` }}
          />
        </div>
        <div className="mt-1.5 flex items-center justify-between text-sm font-bold uppercase tracking-[0.16em] text-white/70">
          <span>{t3(lang, "levelOf10").replace("{n}", level || 0)}</span>
          <span>{t3(lang, "bestEver").replace("{n}", bestLevel || 0)}</span>
        </div>
      </div>
    </div>
  );
}

function Cell({ label, value, accent = "text-white", prefix = "", suffix = "" }) {
  return (
    <div className="rounded-xl border border-white/10 bg-white/[0.04] px-1 py-2 text-center">
      <p className={cn("font-heading text-base leading-none tabular-nums", accent)}>
        {prefix}
        <CountUp value={value} />
        {suffix && <span className="text-xs text-white/70">{suffix}</span>}
      </p>
      <p className="mt-1 text-sm uppercase tracking-[0.14em] text-white/70">{label}</p>
    </div>
  );
}

export default ResultStats;