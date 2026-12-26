import { Check, Gift } from "lucide-react";
import { MISSIONS, missionProgress } from "@/lib/economy";
import { cn } from "@/lib/utils";
import { t, useLang } from "@/lib/i18n";

export function MissionsCard({ profile, onClaim, compact }) {
  const lang = useLang();
  const tr = (key, fallback) => { const s = t(lang, key); return s === key ? fallback : s; };
  // Compact (home) view: claimable first, then in-progress, claimed last —
  // slicing the first 3 forever hid later missions once early ones claimed.
  const rank = (m) => {
    const claimed = (profile?.missions_claimed || []).includes(m.id);
    const done = missionProgress(profile, m) >= m.target;
    return claimed ? 2 : done ? 0 : 1;
  };
  const list = compact ? [...MISSIONS].sort((a, b) => rank(a) - rank(b)).slice(0, 3) : MISSIONS;
  return (
    <section className="rounded-2xl border border-white/10 bg-white/[0.04] p-4">
      <div className="flex items-center gap-2">
        <Gift className="h-4 w-4 text-fuchsia-300" />
        <p className="text-xs font-bold uppercase tracking-[0.22em] text-white/70">{t(lang, "mis_title")}</p>
      </div>
      <div className="mt-3 grid gap-2.5">
        {list.map((m) => {
          const progress = missionProgress(profile, m);
          const pct = Math.round((progress / m.target) * 100);
          const claimed = (profile?.missions_claimed || []).includes(m.id);
          const done = progress >= m.target;
          return (
            <div key={m.id} className="rounded-xl border border-white/10 bg-white/[0.02] p-2.5">
              <div className="flex items-center gap-2">
                <div className="min-w-0 flex-1">
                  <p className="truncate text-xs font-bold text-white">{tr("mission_" + m.id, m.title)}</p>
                  <p className="truncate text-xs text-white/70">{tr("missionDesc_" + m.id, m.desc)}</p>
                </div>
                <span className="shrink-0 text-xs font-bold text-amber-300">
                  {m.coins ? `+${m.coins}🪙` : ""}
                  {m.gems ? ` +${m.gems}💎` : ""}
                  {m.hearts ? ` +${m.hearts}❤️` : ""}
                </span>
              </div>
              <div className="mt-2 flex items-center gap-2">
                <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-white/10">
                  <div
                    className={cn(
                      "h-full rounded-full transition-all duration-500",
                      done ? "bg-emerald-400" : "bg-fuchsia-400",
                    )}
                    style={{ width: `${pct}%` }}
                  />
                </div>
                <span className="w-12 text-right text-sm tabular-nums text-white/70">
                  {progress}/{m.target}
                </span>
                <button
                  onClick={() => onClaim(m)}
                  disabled={!done || claimed}
                  className={cn(
                    "flex h-6 shrink-0 items-center gap-1 rounded-md px-2 text-sm font-bold uppercase tracking-wider transition-all",
                    claimed
                      ? "bg-white/5 text-white/70"
                      : done
                        ? "bg-emerald-400 text-[#0a0714]"
                        : "bg-white/5 text-white/70",
                  )}
                >
                  {claimed ? <Check className="h-3 w-3" /> : t(lang, "claimBtn")}
                </button>
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
}

export default MissionsCard;