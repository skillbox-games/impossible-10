import { DAILY_REWARDS, comebackBonus, nextStreakMilestone } from "@/lib/economy";
import { t4 } from "@/lib/i18n4";
import { todayKey } from "@/lib/gameLogic";
import { cn } from "@/lib/utils";
import { t, useLang } from "@/lib/i18n";

export function DailyRewardCard({ profile, onClaim, busy }) {
  const lang = useLang();
  const last = profile?.last_daily_claim || "";
  const streak = profile?.daily_streak || 0;
  const today = todayKey();
  const claimedToday = last === today;
  // Calendar-day gap (not 24h arithmetic, which skips/repeats a date
  // around DST transitions). One freeze per missed day saves the streak
  // — the card must promise the same day claimDaily will actually pay.
  const gap = last
    ? Math.round((Date.parse(`${today}T00:00:00Z`) - Date.parse(`${last}T00:00:00Z`)) / 86400000)
    : Infinity;
  const freezeSaves = !claimedToday && gap > 1 && streak > 0
    && (profile?.streak_freezes || 0) >= gap - 1;
  const alive = gap === 0 || gap === 1 || freezeSaves;
  const shownStreak = alive ? streak : 0;
  const day = claimedToday
    ? ((streak - 1) % 7) + 1
    : ((alive ? streak : 0) % 7) + 1;
  const nextMilestone = nextStreakMilestone(shownStreak);
  // Returning after the streak died: promise the exact comeback payout
  // claimDaily will pay (shared comebackBonus), never a different number.
  const comeback = !claimedToday && !alive ? comebackBonus(gap, streak) : 0;

  return (
    <section className="rounded-2xl border border-white/10 bg-white/[0.04] p-4">
      <div className="flex items-center justify-between">
        <div>
          <p className="text-xs font-bold uppercase tracking-[0.22em] text-white/70">
            {t(lang, "daily_title")}
          </p>
          <p className="font-heading mt-0.5 text-base text-white">
            {t(lang, "daily_dayOf").replace("{day}", day)}
          </p>
        </div>
        <span className="rounded-full bg-amber-400/15 px-2.5 py-1 text-xs font-bold uppercase tracking-wider text-amber-300">
          {t(lang, "daily_streak").replace("{n}", shownStreak)}
          {(profile?.streak_freezes || 0) > 0 ? ` · 🧊×${profile.streak_freezes}` : ""}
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
                    ? "border-white/10 bg-white/[0.02] opacity-75"
                    : "border-white/10 bg-white/[0.02]",
              )}
            >
              <span className="text-sm font-bold text-white/70">{r.day}</span>
              <span className="text-xs leading-none">
                {r.gems ? "💎" : "🪙"}
                {r.freeze ? "🧊" : ""}
              </span>
              <span className="text-sm tabular-nums text-white/75">
                {r.gems ? r.gems : r.coins}
              </span>
            </div>
          );
        })}
      </div>

      {nextMilestone && (
        <p className="mt-2.5 text-center text-xs font-bold text-orange-200">
          {t4(lang, "streak_next", {
            n: nextMilestone.at,
            coins: nextMilestone.coins,
            gems: nextMilestone.gems ? ` +${nextMilestone.gems} 💎` : "",
          })}
        </p>
      )}

      {comeback > 0 && (
        <p className="mt-2.5 rounded-xl border border-pink-400/40 bg-pink-400/10 px-3 py-2 text-center text-sm font-black text-pink-200">
          {t4(lang, "comeback_card", { coins: comeback })}
        </p>
      )}

      {claimedToday && (() => {
        const next = DAILY_REWARDS[day % 7];
        const extra = `${next.gems ? ` +${next.gems} 💎` : ""}${next.freeze ? " +🧊" : ""}`;
        return (
          <p className="mt-2.5 rounded-xl border border-amber-400/40 bg-amber-400/10 px-3 py-2 text-center text-sm font-black text-amber-200">
            {t4(lang, "daily_tomorrow", { n: next.coins, extra })}
          </p>
        );
      })()}

      <button
        onClick={onClaim}
        disabled={claimedToday || busy}
        className={cn(
          "mt-3 h-11 w-full rounded-xl text-[12px] font-bold uppercase tracking-wider transition-all active:scale-95",
          claimedToday
            ? "border border-white/10 bg-white/5 text-white/70"
            : "bg-emerald-400 text-[#0a0714] shadow-[0_0_24px_-6px_rgba(0,255,190,0.9)]",
        )}
      >
        {claimedToday ? t(lang, "daily_claimed") : t(lang, "daily_claimBtn")}
      </button>
    </section>
  );
}

export default DailyRewardCard;