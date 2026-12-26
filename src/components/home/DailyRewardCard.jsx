import { DAILY_REWARDS } from "@/lib/economy";
import { todayKey } from "@/lib/gameLogic";
import { cn } from "@/lib/utils";

export function DailyRewardCard({ profile, onClaim, busy }) {
  const last = profile?.last_daily_claim || "";
  const streak = profile?.daily_streak || 0;
  const today = todayKey();
  const claimedToday = last === today;
  const yesterday = todayKey(new Date(Date.now() - 86400000));
  const alive = last === today || last === yesterday;
  const day = claimedToday
    ? ((streak - 1) % 7) + 1
    : ((alive ? streak : 0) % 7) + 1;

  return (
    <section className="rounded-2xl border border-white/10 bg-white/[0.04] p-4">
      <div className="flex items-center justify-between">
        <div>
          <p className="text-[10px] font-bold uppercase tracking-[0.22em] text-white/40">
            Daily reward
          </p>
          <p className="font-heading mt-0.5 text-base text-white">
            Day {day} of 7
          </p>
        </div>
        <span className="rounded-full bg-amber-400/15 px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider text-amber-300">
          Streak {streak}
        </span>
      </div>

      <div className="mt-3 grid grid-cols-7 gap-1">
        {DAILY_REWARDS.map((r) => {
          const done = r.day < day || (r.day === day && claimedToday);
          const active = r.day === day && !claimedToday;
          return (
            <div
              key={r.day}
              className={cn(
                "flex flex-col items-center gap-0.5 rounded-lg border py-1.5",
                active
                  ? "border-emerald-400/60 bg-emerald-400/15"
                  : done
                    ? "border-white/10 bg-white/[0.02] opacity-50"
                    : "border-white/10 bg-white/[0.02]",
              )}
            >
              <span className="text-[9px] font-bold text-white/35">{r.day}</span>
              <span className="text-[10px] leading-none">
                {r.gems ? "💎" : "🪙"}
                {r.freeze ? "🧊" : ""}
              </span>
              <span className="text-[9px] tabular-nums text-white/50">
                {r.gems ? r.gems : r.coins}
              </span>
            </div>
          );
        })}
      </div>

      <button
        onClick={onClaim}
        disabled={claimedToday || busy}
        className={cn(
          "mt-3 h-10 w-full rounded-xl text-[12px] font-bold uppercase tracking-wider transition-all active:scale-95",
          claimedToday
            ? "border border-white/10 bg-white/5 text-white/35"
            : "bg-emerald-400 text-[#0a0714] shadow-[0_0_24px_-6px_rgba(0,255,190,0.9)]",
        )}
      >
        {claimedToday ? "Claimed today — come back tomorrow" : "Claim reward"}
      </button>
    </section>
  );
}

export default DailyRewardCard;