import { useState } from "react";
import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { Lock, Play } from "lucide-react";
import { LevelPath } from "@/components/map/LevelPath";
import { NeonButton } from "@/components/game/NeonButton";
import { useProfile } from "@/lib/ProfileContext";
import { MAPS } from "@/lib/maps";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/_app/map")({
  head: () => ({ meta: [{ title: "Maps — IMPOSSIBLE 10" }] }),
  component: MapPage,
});

function MapPage() {
  const { profile, setCurrentMap } = useProfile();
  const unlocked = profile?.unlocked_map || 1;
  const [selectedMap, setSelectedMap] = useState(profile?.current_map || 1);
  const [selected, setSelected] = useState(null);
  const navigate = useNavigate();
  const meta = MAPS[selectedMap - 1];
  const best = (profile?.map_progress || {})[selectedMap] || (selectedMap === 1 ? profile?.best_level || 0 : 0);

  return (
    <div>
      <header className="arena-banner px-4 py-5 text-center">
        <div className="animate-bounce-soft relative text-5xl">🗺️</div>
        <h1 className="font-heading text-outline relative mt-1 text-4xl font-extrabold text-white sm:text-5xl">WORLD MAP</h1>
        <p className="relative mt-1 text-sm font-bold text-white/90 text-outline-sm">10 maps · 100 traps · beat Level 10 to unlock the next map. Nobody finishes all 10.</p>
      </header>

      <div className="mt-5 grid grid-cols-2 gap-2.5 sm:grid-cols-3 lg:grid-cols-5">
        {MAPS.map((m) => {
          const locked = m.n > unlocked;
          const prog = (profile?.map_progress || {})[m.n] || (m.n === 1 ? profile?.best_level || 0 : 0);
          return (
            <button key={m.n} disabled={locked}
              onClick={() => { setSelectedMap(m.n); setSelected(null); setCurrentMap(m.n); }}
              className={cn("mode-tile bg-gradient-to-b p-3 text-left", m.grad,
                selectedMap === m.n ? "border-white/60 scale-[1.02]" : "border-white/12",
                locked && "opacity-45 saturate-0")}>
              <span className="text-3xl">{locked ? "🔒" : m.icon}</span>
              <span className="mt-1 block text-sm font-bold uppercase tracking-wide text-white">Map {m.n}</span>
              <span className="block truncate text-base font-bold" style={{ color: m.accent }}>{m.name}</span>
              <span className="mt-1 block text-xs text-white/55">{locked ? `Beat Map ${m.n - 1} Level 10` : prog >= 10 ? "✅ Beaten" : `Best: Level ${prog}/10`}</span>
              <span className="mt-2 block h-1.5 overflow-hidden rounded-full bg-white/15">
                <span className="block h-full rounded-full" style={{ width: `${Math.min(100, prog * 10)}%`, background: m.accent }} />
              </span>
            </button>
          );
        })}
      </div>

      <section className={cn("mt-5 rounded-3xl border border-white/12 bg-gradient-to-b p-4 sm:p-6", meta.grad)}>
        <h2 className="font-heading text-center text-2xl text-white sm:text-3xl">{meta.icon} MAP {meta.n}: {meta.name}</h2>
        <p className="mt-1 text-center text-base text-white/60">{meta.tag}</p>
        <div className="mt-3"><LevelPath best={best} selected={selected} onSelect={setSelected} /></div>
        <NeonButton className="mt-3 w-full" size="lg"
          onClick={() => navigate({ to: "/play", search: { nick: profile?.nickname || "", map: selectedMap } })}>
          <Play className="h-5 w-5" /> PLAY MAP {selectedMap}
        </NeonButton>
        <p className="mt-2 flex items-center justify-center gap-1 text-center text-sm text-white/45">
          <Lock className="h-3.5 w-3.5" /> Runs start at Level 1 of this map · unlimited retries
        </p>
      </section>
    </div>
  );
}
