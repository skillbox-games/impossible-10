import { useState } from "react";
import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { Play } from "lucide-react";
import { LevelPath } from "@/components/map/LevelPath";
import { Mascot } from "@/components/game/Mascot";
import { NeonButton } from "@/components/game/NeonButton";
import { useProfile } from "@/lib/ProfileContext";
import { LEVEL_META } from "@/lib/gameData";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/_app/map")({
  head: () => ({ meta: [{ title: "Level Map — IMPOSSIBLE 10" }] }),
  component: MapPage,
});

function MapPage() {
  const { profile } = useProfile();
  const best = profile?.best_level || 0;
  const [selected, setSelected] = useState(null);
  const navigate = useNavigate();

  const meta = selected ? LEVEL_META[selected - 1] : null;
  const state = selected
    ? selected <= best
      ? "Beaten"
      : selected === best + 1
        ? "Current"
        : "Locked"
    : "";

  return (
    <div>
      <header className="text-center">
        <p className="text-[10px] font-bold uppercase tracking-[0.3em] text-white/35">The climb</p>
        <h1 className="font-heading mt-1 text-3xl text-white">LEVEL MAP</h1>
        <p className="mt-1.5 text-xs text-white/45">
          {best >= 10 ? "All 10 beaten. You are the 1%." : `Level ${best + 1} is your wall right now.`}
        </p>
      </header>

      <div className="mt-4">
        <Mascot mood="map" />
      </div>

      <div className="mt-3">
        <LevelPath best={best} selected={selected} onSelect={setSelected} />
      </div>

      <div
        className={cn(
          "sticky bottom-24 mt-2 rounded-2xl border p-4 transition-colors",
          meta ? "border-white/15 bg-white/[0.06]" : "border-white/10 bg-white/[0.03]",
        )}
      >
        {meta ? (
          <>
            <div className="flex items-center gap-2">
              <span className="text-xl">{meta.icon}</span>
              <p className="font-heading text-base text-white">
                {meta.n}. {meta.name}
              </p>
              <span
                className={cn(
                  "ml-auto rounded-full px-2 py-0.5 text-[9px] font-bold uppercase tracking-wider",
                  state === "Beaten" && "bg-emerald-400/20 text-emerald-300",
                  state === "Current" && "bg-white/15 text-white",
                  state === "Locked" && "bg-white/5 text-white/35",
                )}
              >
                {state}
              </span>
            </div>
            <p className="mt-1 text-xs text-white/45">{meta.tag}</p>
          </>
        ) : (
          <p className="text-center text-xs text-white/40">
            Tap a node to see the trap. Runs always start at Level 1.
          </p>
        )}

        <NeonButton
          className="mt-3 w-full"
          onClick={() => navigate({ to: "/play", search: { nick: profile?.nickname || "" } })}
        >
          <Play className="h-4 w-4" /> START A RUN
        </NeonButton>
      </div>
    </div>
  );
}