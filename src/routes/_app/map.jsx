import { useState } from "react";
import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { Lock, Play } from "lucide-react";
import { LevelPath } from "@/components/map/LevelPath";
import { NeonButton } from "@/components/game/NeonButton";
import { useProfile } from "@/lib/ProfileContext";
import { MAPS } from "@/lib/maps";
import { cn } from "@/lib/utils";
import { t, useLang } from "@/lib/i18n";
import { t5 } from "@/lib/i18n5";
import { t6 } from "@/lib/i18n6";
import { slotsForMap } from "@/lib/mapTwists";

export const Route = createFileRoute("/_app/map")({
  head: () => ({ meta: [{ title: "Maps — TRAP TOWN 10" }] }),
  component: MapPage,
});

function MapPage() {
  const lang = useLang();
  const tr = (key, fallback) => { const s = t(lang, key); return s === key ? fallback : s; };
  const { profile, setCurrentMap } = useProfile();
  const unlocked = profile?.unlocked_map || 1;
  // Profile may load after mount: derive from current_map until the
  // player explicitly picks a map (a useState initializer froze Map 1).
  const [pickedMap, setSelectedMap] = useState(null);
  const selectedMap = Math.min(unlocked, pickedMap || profile?.current_map || 1);
  const [selected, setSelected] = useState(null);
  const navigate = useNavigate();
  const meta = MAPS[selectedMap - 1];
  const best = (profile?.map_progress || {})[selectedMap] || (selectedMap === 1 ? profile?.best_level || 0 : 0);

  return (
    <div>
      <header className="arena-banner px-4 py-5 text-center">
        <div className="animate-bounce-soft relative text-5xl">🗺️</div>
        <h1 className="font-heading text-outline relative mt-1 text-4xl font-extrabold text-white sm:text-5xl">{t(lang, "map_world")}</h1>
        <p className="relative mt-1 text-sm font-bold text-white/90 text-outline-sm">{t(lang, "map_sub")}</p>
      </header>

      <div className="mt-5 grid grid-cols-2 gap-2.5 sm:grid-cols-3 lg:grid-cols-5">
        {MAPS.map((m) => {
          const locked = m.n > unlocked;
          const prog = (profile?.map_progress || {})[m.n] || (m.n === 1 ? profile?.best_level || 0 : 0);
          return (
            <button key={m.n} disabled={locked} aria-pressed={selectedMap === m.n}
              onClick={() => { setSelectedMap(m.n); setSelected(null); setCurrentMap(m.n); }}
              style={{ background: m.sky }}
              className={cn("mode-tile relative overflow-hidden p-3 text-left",
                selectedMap === m.n ? "border-white/70 scale-[1.02] ring-2" : "border-white/12",
                locked && "opacity-55 saturate-50")}
              >
              <span className="pointer-events-none absolute -right-1 top-1 text-lg opacity-50" aria-hidden="true">{m.deco[1]}{m.deco[2]}</span>
              <span className="block text-[clamp(1.6rem,6vw,2.2rem)] leading-none drop-shadow" aria-hidden="true">{locked ? "🔒" : m.scene}</span>
              <span className="mt-1 block text-sm font-bold uppercase tracking-wide text-white">{t(lang, "map_mapN").replace("{n}", m.n)}</span>
              <span className="block truncate text-base font-bold" style={{ color: m.accent }}>{tr("mapName" + m.n, m.name)}</span>
              <span className="mt-1 block text-xs font-bold text-amber-200">{t5(lang, `twistName${m.n}`)}</span>
              <span className="mt-1 block text-xs text-white/75">{locked ? t(lang, "map_beatPrev").replace("{n}", m.n - 1) : prog >= 10 ? t(lang, "map_beaten") : t(lang, "map_bestLevel").replace("{n}", prog)}</span>
              <span className="mt-2 block h-1.5 overflow-hidden rounded-full bg-white/15">
                <span className="block h-full rounded-full" style={{ width: `${Math.min(100, prog * 10)}%`, background: m.accent }} />
              </span>
            </button>
          );
        })}
      </div>

      <section className="relative mt-5 overflow-hidden rounded-3xl border border-white/20 p-4 sm:p-6" style={{ background: meta.sky }}>
        <div className="pointer-events-none absolute inset-x-0 top-1 flex justify-between px-3 text-2xl opacity-60" aria-hidden="true">
          <span>{meta.deco[0]} {meta.deco[3]}</span><span>{meta.deco[2]} {meta.deco[1]}</span>
        </div>
        <div className="relative text-center text-[clamp(2.6rem,10vw,4rem)] leading-none drop-shadow-lg" aria-hidden="true">{meta.scene}</div>
        <h2 className="font-heading relative mt-2 text-center text-2xl text-white sm:text-3xl">{meta.icon} {t(lang, "map_mapN").replace("{n}", meta.n).toUpperCase()}: {tr("mapName" + meta.n, meta.name)}</h2>
        <p className="mt-1 text-center text-base text-white/80">{tr("mapTag" + meta.n, meta.tag)}</p>
        <p className="mx-auto mt-2 max-w-md rounded-2xl border-2 border-amber-200/70 bg-black/40 px-4 py-2 text-center text-sm font-black leading-snug text-amber-100">
          {t5(lang, `twistName${meta.n}`)} — {t5(lang, `twistDesc${meta.n}`)}
        </p>
        {slotsForMap(meta.n).length > 0 && (
          <div className="mx-auto mt-2 max-w-md text-center">
            <p className="text-xs font-black uppercase tracking-wide text-rose-200">🆕 {t6(lang, "newTrapsHere")}</p>
            <div className="mt-1.5 flex flex-wrap justify-center gap-1.5">
              {slotsForMap(meta.n).map(({ level, game }) => (
                <span key={level} className="rounded-full border border-white/50 bg-black/45 px-2.5 py-1 text-xs font-extrabold text-white">
                  {t(lang, "level")} {level}: {game === "tapOrder" ? t5(lang, "tapOrderName")
                    : game === "patternEcho" ? t5(lang, "patternName")
                    : game === "arrowRush" ? t5(lang, "arrowName")
                    : t6(lang, `${game}Name`)}
                </span>
              ))}
            </div>
          </div>
        )}
        <div className="mt-3"><LevelPath best={best} selected={selected} onSelect={setSelected} /></div>
        <NeonButton className="mt-3 w-full" size="lg"
          onClick={() => navigate({ to: "/play", search: { nick: profile?.nickname || "", map: selectedMap } })}>
          <Play className="h-5 w-5" /> {t(lang, "map_playMap").replace("{n}", selectedMap)}
        </NeonButton>
        <p className="mt-2 flex items-center justify-center gap-1 text-center text-sm text-white/70">
          <Lock className="h-3.5 w-3.5" /> {t(lang, "map_runsNote")}
        </p>
      </section>
    </div>
  );
}
