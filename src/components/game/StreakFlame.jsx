import { Flame } from "lucide-react";
import { cn } from "@/lib/utils";
import { useLang } from "@/lib/i18n";
import { t3 } from "@/lib/i18n3";

/** Daily login streak, visible on the home screen. */
export function StreakFlame({ streak = 0, claimedToday = false, className }) {
  const lang = useLang();
  return (
    <div
      className={cn(
        "flex items-center gap-2 rounded-xl border px-3 py-2",
        streak > 0
          ? "border-amber-400/35 bg-amber-400/[0.08]"
          : "border-white/10 bg-white/[0.035]",
        className,
      )}
    >
      <Flame
        className={cn(
          "h-5 w-5 shrink-0",
          streak > 0 ? "animate-flame fill-amber-400 text-amber-400" : "text-white/25",
        )}
      />
      <div className="min-w-0 flex-1">
        <p className="text-[13px] font-bold leading-tight text-white">
          {streak > 0 ? t3(lang, "dayStreak").replace("{n}", streak) : t3(lang, "startStreak")}
        </p>
        <p className="text-xs leading-tight text-white/40">
          {claimedToday ? t3(lang, "claimedToday") : t3(lang, "claimDaily")}
        </p>
      </div>
    </div>
  );
}

export default StreakFlame;