import { Link, createFileRoute } from "@tanstack/react-router";
import { LevelList, Panel } from "@/components/game/HomeSections";
import { POWER_UPS } from "@/lib/economy";
import { NeonButton } from "@/components/game/NeonButton";
import { useLang } from "@/lib/i18n";
import { t2 } from "@/lib/i18n2";

export const Route = createFileRoute("/_app/how-to-play")({
  head: () => ({
    meta: [
      { title: "How to Play — TRAP TOWN 10" },
      { name: "description", content: "Rules, the 10 levels and how power-ups work." },
    ],
  }),
  component: HowToPlayPage,
});

function HowToPlayPage() {
  const lang = useLang();
  return (
    <div>
      <header className="arena-banner px-4 py-5 text-center">
        <div className="animate-bounce-soft relative text-5xl">🦊</div>
        <h1 className="font-heading text-outline relative mt-1 text-4xl font-extrabold text-white">{t2(lang, "howToPlay")}</h1>
      </header>

      <Panel className="mt-4">
        <ol className="grid gap-3 text-sm text-white/70">
          {["rule1", "rule2", "rule3", "rule4", "rule5", "rule6"].map((k, i) => (
            <li key={i} className="flex gap-3">
              <span className="font-heading shrink-0 text-emerald-400">{i + 1}</span>
              <span>{t2(lang, k)}</span>
            </li>
          ))}
        </ol>
      </Panel>

      <section className="mt-6">
        <h2 className="font-heading text-xs uppercase tracking-[0.22em] text-white/70">
          {t2(lang, "traps10")}
        </h2>
        <div className="mt-2">
          <LevelList />
        </div>
      </section>

      <section className="mt-6">
        <h2 className="font-heading text-xs uppercase tracking-[0.22em] text-white/70">
          {t2(lang, "powerUps")}
        </h2>
        <div className="mt-2 grid gap-2">
          {POWER_UPS.map((p) => (
            <div
              key={p.id}
              className="flex items-center gap-3 rounded-xl border border-white/10 bg-white/[0.03] p-3"
            >
              <span className="text-xl">{p.icon}</span>
              <div className="min-w-0 flex-1">
                <p className="text-sm font-bold text-white">{t2(lang, "pu_" + p.id + "_name")}</p>
                <p className="text-sm text-white/70">{t2(lang, "pu_" + p.id + "_desc")}</p>
              </div>
            </div>
          ))}
          <div className="flex items-center gap-3 rounded-xl border border-rose-400/25 bg-rose-500/[0.07] p-3">
            <span className="text-xl">⏭</span>
            <div className="min-w-0 flex-1">
              <p className="text-sm font-bold text-white">{t2(lang, "skippingRules")}</p>
              <p className="text-sm text-white/70">{t2(lang, "skippingDesc")}</p>
            </div>
          </div>
        </div>
      </section>

      <section className="mt-6">
        <h2 className="font-heading text-lg font-extrabold text-white text-outline-sm">{t2(lang, "tourney1v1")}</h2>
        <Panel className="mt-2">
          <ol className="grid gap-2.5 text-sm font-semibold text-white/85">
            {["htpT1", "htpT2", "htpT3", "htpT4", "htpT5"].map((k) => <li key={k}>{t2(lang, k)}</li>)}
          </ol>
          <Link to="/tournament" className="btn-3d btn-gold mt-3 w-full py-3 text-lg">{t2(lang, "enterTournament")}</Link>
        </Panel>
      </section>

      <section className="mt-6">
        <h2 className="font-heading text-xs uppercase tracking-[0.22em] text-white/70">
          {t2(lang, "fairPlay")}
        </h2>
        <Panel className="mt-2">
          <p className="text-[12px] leading-relaxed text-white/75">{t2(lang, "fairPlayDesc")}</p>
        </Panel>
      </section>

      <p className="mt-4 text-center text-sm text-white/70">{t2(lang, "freeForeverNote")}</p>

      <NeonButton as={Link} to="/play" size="lg" className="mt-4 w-full">
        {t2(lang, "letsGo")}
      </NeonButton>
    </div>
  );
}