import { createFileRoute } from "@tanstack/react-router";
import { toast } from "sonner";
import { useProfile } from "@/lib/ProfileContext";
import { ACHIEVEMENTS, MISSIONS, missionProgress } from "@/lib/economy";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/_app/achievements")({
  head: () => ({ meta: [{ title: "Badges & Missions — IMPOSSIBLE 10" }] }),
  component: AchievementsPage,
});

function AchievementsPage() {
  const { profile, claimMission } = useProfile();
  const unlocked = profile?.achievements || [];

  const onClaim = async (mission) => {
    const res = await claimMission(mission);
    if (res?.ok) toast.success(`${mission.title} reward claimed`);
    else if (res?.reason === "progress") toast.error("Not finished yet");
  };

  return (
    <div>
      <header className="text-center">
        <p className="text-[10px] font-bold uppercase tracking-[0.3em] text-white/35">Progress</p>
        <h1 className="font-heading mt-1 text-3xl text-white">BADGES</h1>
        <p className="mt-1.5 text-xs text-white/45">
          {unlocked.length} of {ACHIEVEMENTS.length} unlocked
        </p>
      </header>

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
              <p className="mt-1.5 text-xs font-bold text-white">{a.title}</p>
              <p className="mt-0.5 text-[10px] leading-snug text-white/40">{a.desc}</p>
              <p className="mt-1.5 text-[9px] font-bold uppercase tracking-wider text-white/30">
                {a.coins ? `+${a.coins}🪙 ` : ""}
                {a.gems ? `+${a.gems}💎` : ""}
                {!a.coins && !a.gems ? "badge" : ""}
              </p>
            </div>
          );
        })}
      </div>

      <section className="mt-6">
        <h2 className="font-heading text-xs uppercase tracking-[0.22em] text-white/45">Missions</h2>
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
                    <p className="text-sm font-bold text-white">{m.title}</p>
                    <p className="text-[11px] text-white/40">{m.desc}</p>
                  </div>
                  <span className="shrink-0 text-[10px] font-bold text-amber-300">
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
                  <span className="w-12 text-right text-[10px] tabular-nums text-white/35">
                    {progress}/{m.target}
                  </span>
                  <button
                    onClick={() => onClaim(m)}
                    disabled={!done || claimed}
                    className={cn(
                      "h-7 shrink-0 rounded-md px-2.5 text-[9px] font-bold uppercase tracking-wider",
                      claimed
                        ? "bg-white/5 text-white/25"
                        : done
                          ? "bg-emerald-400 text-[#0a0714]"
                          : "bg-white/5 text-white/25",
                    )}
                  >
                    {claimed ? "Claimed" : "Claim"}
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