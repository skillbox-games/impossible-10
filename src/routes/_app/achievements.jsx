import { createFileRoute } from "@tanstack/react-router";
import { toast } from "sonner";
import { useProfile } from "@/lib/ProfileContext";
import { ACHIEVEMENTS, MISSIONS, PASS_TIERS, metricValue, missionProgress, nextPassTier } from "@/lib/economy";
import { t4 } from "@/lib/i18n4";
import { LEVEL_META } from "@/lib/gameData";
import { cn } from "@/lib/utils";
import { useLang } from "@/lib/i18n";
import { t2 } from "@/lib/i18n2";

export const Route = createFileRoute("/_app/achievements")({
  head: () => ({ meta: [{ title: "Badges & Missions — TRAP TOWN 10" }] }),
  component: AchievementsPage,
});

function AchievementsPage() {
  const lang = useLang();
  const { profile, claimMission, claimPassTier } = useProfile();
  const unlocked = profile?.achievements || [];
  const pctDone = Math.round((unlocked.length / ACHIEVEMENTS.length) * 100);
  const closest = ACHIEVEMENTS
    .filter((a) => !unlocked.includes(a.id))
    .map((a) => ({ a, ratio: Math.min(1, metricValue(profile, a.metric) / a.target) }))
    .sort((x, y) => y.ratio - x.ratio)[0];

  const onClaim = async (mission) => {
    const res = await claimMission(mission);
    if (res?.ok) toast.success(t2(lang, "rewardClaimed", { title: t2(lang, "mis_" + mission.id + "_title") }));
    else if (res?.reason === "progress") toast.error(t2(lang, "notFinished"));
  };

  return (
    <div>
      <header className="arena-banner px-4 py-5 text-center">
        <div className="animate-bounce-soft relative text-5xl">🏅</div>
        <h1 className="font-heading text-outline relative mt-1 text-4xl font-extrabold text-white">{t2(lang, "badges")}</h1>
        <p className="relative mt-1 text-sm font-bold text-white/90 text-outline-sm">
          {t2(lang, "unlockedOf", { a: unlocked.length, b: ACHIEVEMENTS.length })}
          {" · "}{t4(lang, "ach_pct", { n: pctDone })}
        </p>
        <div className="relative mx-auto mt-3 h-4 max-w-sm overflow-hidden rounded-full border-2 border-white/70 bg-black/40">
          <div className="h-full bg-gradient-to-r from-amber-300 to-pink-500 transition-all duration-700"
            style={{ width: pctDone + "%" }} />
        </div>
        {closest ? (
          <p className="relative mt-2 text-sm font-black text-amber-200 text-outline-sm">
            {t4(lang, "ach_nextUp")}: {t2(lang, "ach_" + closest.a.id + "_title")}
            {" "}({t4(lang, "ach_progress", {
              a: Math.min(metricValue(profile, closest.a.metric), closest.a.target),
              b: closest.a.target,
            })})
          </p>
        ) : (
          <p className="relative mt-2 text-sm font-black text-amber-200 text-outline-sm">{t4(lang, "ach_allDone")}</p>
        )}
      </header>

      <section className="panel-dark mt-4 p-4" aria-label={t4(lang, "pass_title")}>
        <h2 className="font-heading text-lg font-extrabold text-white text-outline-sm">{t4(lang, "pass_title")}</h2>
        <p className="text-sm font-semibold text-white/70">{t4(lang, "pass_desc")}</p>
        <p className="mt-1 text-sm font-black text-cyan-200">
          ⭐ {t4(lang, "pass_xp", { n: profile?.xp || 0 })}
          {" · "}
          {nextPassTier(profile?.xp || 0)
            ? t4(lang, "pass_next", { n: nextPassTier(profile?.xp || 0).xp })
            : t4(lang, "pass_done")}
        </p>
        <div className="mt-2 h-3 overflow-hidden rounded-full border border-white/30 bg-black/40">
          <div className="h-full bg-gradient-to-r from-cyan-300 to-fuchsia-500 transition-all"
            style={{ width: Math.min(100, ((profile?.xp || 0) / 2000) * 100) + "%" }} />
        </div>
        <div className="mt-3 grid grid-cols-4 gap-2 sm:grid-cols-5">
          {PASS_TIERS.map((tier) => {
            const claimed = (profile?.pass_claimed || []).includes(tier.tier);
            const ready = (profile?.xp || 0) >= tier.xp && !claimed;
            return (
              <button key={tier.tier} disabled={!ready}
                onClick={async () => { const r = await claimPassTier(tier.tier); if (r?.ok) toast.success(t4(lang, "pass_tier", { n: tier.tier }) + " 🎁"); }}
                className={cn("rounded-2xl border p-2 text-center",
                  ready ? "border-amber-200 bg-gradient-to-b from-amber-300 to-pink-500 text-white shadow-[0_4px_0_rgba(0,0,0,.35)] active:scale-95"
                    : claimed ? "border-emerald-400/40 bg-emerald-400/10 text-white/80"
                    : "border-white/10 bg-white/[0.03] text-white/70")}>
                <span className="block text-[11px] font-black uppercase">{t4(lang, "pass_tier", { n: tier.tier })}</span>
                <span className="block text-sm font-extrabold">{tier.coins} 🪙{tier.gems ? ` +${tier.gems}💎` : ""}{tier.item ? " 🎁" : ""}</span>
                <span className="block text-[11px] font-bold">{claimed ? t4(lang, "pass_claimed") : ready ? t4(lang, "pass_claim") : `${tier.xp} XP`}</span>
              </button>
            );
          })}
        </div>
      </section>

      <section className="panel-dark mt-4 p-4" aria-label={t2(lang, "stickerAlbum")}>
        <h2 className="font-heading text-lg font-extrabold text-white text-outline-sm">{t2(lang, "stickerAlbum")}</h2>
        <p className="text-sm font-semibold text-white/70">{t2(lang, "stickerDesc")}</p>
        <div className="mt-3 grid grid-cols-5 gap-2">
          {LEVEL_META.map((l) => {
            const has = (profile?.best_level || 0) >= l.n;
            return (
              <div key={l.n} title={t2(lang, "lvl" + l.n + "Name")}
                className={"grid aspect-square place-items-center rounded-2xl border-[2.5px] text-center " +
                  (has ? "border-amber-200 bg-gradient-to-b from-amber-300 to-pink-500 shadow-[0_4px_0_rgba(0,0,0,.35)]"
                       : "border-dashed border-white/35 bg-black/25 opacity-55")}>
                <span>
                  <span className="block text-2xl leading-none">{has ? l.icon : "❓"}</span>
                  <span className="mt-0.5 block text-[10px] font-black text-white text-outline-sm">{t2(lang, "lvN", { n: l.n })}</span>
                </span>
              </div>
            );
          })}
        </div>
      </section>

      <div className="mt-4 grid grid-cols-2 gap-2">
        {ACHIEVEMENTS.map((a) => {
          const has = unlocked.includes(a.id);
          return (
            <div
              key={a.id}
              className={cn(
                "rounded-2xl border p-3",
                has ? "border-amber-400/40 bg-amber-400/[0.08]" : "border-white/10 bg-white/[0.03] opacity-70",
              )}
            >
              <div className="text-2xl">{has ? "🏅" : "🔒"}</div>
              <p className="mt-1.5 text-xs font-bold text-white">{t2(lang, "ach_" + a.id + "_title")}</p>
              <p className="mt-0.5 text-xs leading-snug text-white/70">{t2(lang, "ach_" + a.id + "_desc")}</p>
              <p className="mt-1.5 text-sm font-bold uppercase tracking-wider text-white/70">
                {a.coins ? `+${a.coins}🪙 ` : ""}
                {a.gems ? `+${a.gems}💎` : ""}
                {!a.coins && !a.gems ? t2(lang, "badgeWord") : ""}
              </p>
              {(() => {
                const val = Math.min(metricValue(profile, a.metric), a.target);
                const pct = Math.round((val / a.target) * 100);
                return (
                  <div className="mt-2 flex items-center gap-1.5">
                    <div className="h-2 flex-1 overflow-hidden rounded-full bg-white/10">
                      <div className={cn("h-full rounded-full transition-all duration-500",
                        has ? "bg-amber-300" : "bg-cyan-400")}
                        style={{ width: pct + "%" }} />
                    </div>
                    <span className="text-[11px] font-bold tabular-nums text-white/70">
                      {t4(lang, "ach_progress", { a: val.toLocaleString("en-US"), b: a.target.toLocaleString("en-US") })}
                    </span>
                  </div>
                );
              })()}
            </div>
          );
        })}
      </div>

      <section className="mt-6">
        <h2 className="font-heading text-xs uppercase tracking-[0.22em] text-white/70">{t2(lang, "missions")}</h2>
        <div className="mt-2 grid gap-2">
          {MISSIONS.map((m) => {
            const progress = missionProgress(profile, m);
            const pct = Math.round((progress / m.target) * 100);
            const claimed = (profile?.missions_claimed || []).includes(m.id);
            const done = progress >= m.target;
            return (
              <div key={m.id} className="rounded-xl border border-white/10 bg-white/[0.03] p-3">
                <div className="flex items-start gap-2">
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-bold text-white">{t2(lang, "mis_" + m.id + "_title")}</p>
                    <p className="text-sm text-white/70">{t2(lang, "mis_" + m.id + "_desc")}</p>
                  </div>
                  <span className="shrink-0 text-xs font-bold text-amber-300">
                    {m.coins ? `+${m.coins}🪙` : ""} {m.gems ? `+${m.gems}💎` : ""}{" "}
                    {m.hearts ? `+${m.hearts}❤️` : ""}
                  </span>
                </div>
                <div className="mt-2 flex items-center gap-2">
                  <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-white/10">
                    <div
                      className={cn("h-full rounded-full", done ? "bg-emerald-400" : "bg-fuchsia-400")}
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                  <span className="w-12 text-right text-xs tabular-nums text-white/70">
                    {progress}/{m.target}
                  </span>
                  <button
                    onClick={() => onClaim(m)}
                    disabled={!done || claimed}
                    className={cn(
                      "h-7 shrink-0 rounded-md px-2.5 text-sm font-bold uppercase tracking-wider",
                      claimed
                        ? "bg-white/5 text-white/55"
                        : done
                          ? "bg-emerald-400 text-[#0a0714]"
                          : "bg-white/5 text-white/55",
                    )}
                  >
                    {claimed ? t2(lang, "claimed") : t2(lang, "claim")}
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
}