import { Link, createFileRoute } from "@tanstack/react-router";
import { LevelList, Panel } from "@/components/game/HomeSections";
import { POWER_UPS } from "@/lib/economy";
import { NeonButton } from "@/components/game/NeonButton";

export const Route = createFileRoute("/_app/how-to-play")({
  head: () => ({
    meta: [
      { title: "How to Play — IMPOSSIBLE 10" },
      { name: "description", content: "Rules, the 10 levels and how power-ups work." },
    ],
  }),
  component: HowToPlayPage,
});

function HowToPlayPage() {
  return (
    <div>
      <header className="arena-banner px-4 py-5 text-center">
        <div className="animate-bounce-soft relative text-5xl">🦊</div>
        <h1 className="font-heading text-outline relative mt-1 text-4xl font-extrabold text-white">HOW TO PLAY</h1>
      </header>

      <Panel className="mt-4">
        <ol className="grid gap-3 text-sm text-white/70">
          {[
            "One run = 10 levels, played in order. Each level is a different trap.",
            "Every run starts with 3 hearts (upgradeable to 4 or 5). Fail a level, lose one. At zero the run ends — but starting a new run refills them instantly.",
            "Playing is unlimited and free forever. No waiting, no cooldowns, no energy meter.",
            "Fast answers score more. Passing levels in a row builds a streak bonus.",
            "Passing levels earns coins. Gems are rare: milestones, tournaments, achievements and chests.",
            "Survive Level 10 and you join the 1% — plus 10 gems and the Crown of the 1% frame.",
          ].map((line, i) => (
            <li key={i} className="flex gap-3">
              <span className="font-heading shrink-0 text-emerald-400">{i + 1}</span>
              <span>{line}</span>
            </li>
          ))}
        </ol>
      </Panel>

      <section className="mt-6">
        <h2 className="font-heading text-xs uppercase tracking-[0.22em] text-white/45">
          The 10 traps
        </h2>
        <div className="mt-2">
          <LevelList />
        </div>
      </section>

      <section className="mt-6">
        <h2 className="font-heading text-xs uppercase tracking-[0.22em] text-white/45">
          Power-ups
        </h2>
        <div className="mt-2 grid gap-2">
          {POWER_UPS.map((p) => (
            <div
              key={p.id}
              className="flex items-center gap-3 rounded-xl border border-white/10 bg-white/[0.03] p-3"
            >
              <span className="text-xl">{p.icon}</span>
              <div className="min-w-0 flex-1">
                <p className="text-sm font-bold text-white">{p.name}</p>
                <p className="text-sm text-white/45">{p.desc}</p>
              </div>
            </div>
          ))}
          <div className="flex items-center gap-3 rounded-xl border border-rose-400/25 bg-rose-500/[0.07] p-3">
            <span className="text-xl">⏭</span>
            <div className="min-w-0 flex-1">
              <p className="text-sm font-bold text-white">Skipping rules</p>
              <p className="text-sm text-white/45">
                Max 2 skips per run. Skipped levels give 0 points, break your streak, and Level 10
                can never be skipped.
              </p>
            </div>
          </div>
        </div>
      </section>

      <section className="mt-6">
        <h2 className="font-heading text-lg font-extrabold text-white text-outline-sm">🏆 Tournaments & 1v1</h2>
        <Panel className="mt-2">
          <ol className="grid gap-2.5 text-sm font-semibold text-white/85">
            <li>🏆 <b>Daily Mini Cup</b> (100 🪙) and <b>Weekly Grand Cup</b> (250 🪙): 8 players, knockout bracket — quarter-final, semi-final, FINAL.</li>
            <li>⚔️ Each match is one run. Higher score advances. Your first submitted score per round counts.</li>
            <li>🌍 Real registered players join from anywhere. Empty slots fill with clearly labeled BOTs after a wait, or instantly with START NOW.</li>
            <li>🎁 Prizes: coins, gems and trophies 🏆. Trophies raise your league: Bronze → Silver → Gold → Platinum → Diamond, and unlock Trophy Road rewards.</li>
            <li>⚔️ <b>1v1 Live</b>: join the queue or accept a waiting player. Both pay the stake, winner takes the pot. Coins only — never real money.</li>
          </ol>
          <Link to="/tournament" className="btn-3d btn-gold mt-3 w-full py-3 text-lg">🏆 ENTER A TOURNAMENT</Link>
        </Panel>
      </section>

      <section className="mt-6">
        <h2 className="font-heading text-xs uppercase tracking-[0.22em] text-white/45">
          Fair play
        </h2>
        <Panel className="mt-2">
          <p className="text-[12px] leading-relaxed text-white/55">
            Bot rivals are simulated and tagged "BOT" wherever they appear — their scores drift
            upward through the day so the board moves. Tournament and 1v1 prizes are in-game coins, gems and trophies only. There is no real-money gambling here.
          </p>
        </Panel>
      </section>

      <p className="mt-4 text-center text-sm text-white/35">
        Playing is unlimited and free forever — hearts only exist inside a single run.
      </p>

      <NeonButton as={Link} to="/play" size="lg" className="mt-4 w-full">
        LET'S GO
      </NeonButton>
    </div>
  );
}