import { useEffect, useRef, useState } from "react";
import { LevelFrame, TimerBar, inMountGrace, useCountdown, usePausableTimers, useShiftOnResume } from "./shared";
import { playTone } from "@/lib/sound";
import { cn } from "@/lib/utils";
import { useLang } from "@/lib/i18n";
import { t3 } from "@/lib/i18n3";

// Catch the Star — tap ⭐, never tap 💣. Kid-friendly reflex, no math.
export default function Level5StarCatch({ rng, onDone, boost, map = 1, soundOn = true, paused = false }) {
  const lang = useLang();
  // Balanced by simulation (perfect-player Monte Carlo, 20k runs/map):
  // difficulty must come from speed/bombs, not from star supply luck.
  // Old curve gave a perfect player only 19% on Map 10 (not enough stars
  // spawned); this curve: 99% Map 1 → 84% Map 10 for a perfect player,
  // still brutal for humans at 400ms tile life on a 4x4 grid.
  const NEED = Math.min(20, 11 + map); // stars to catch
  const TOTAL = Math.max(10000, 11000 - (map - 1) * 250);
  const SPAWN = Math.max(240, 500 - (map - 1) * 28); // ms between spawns
  const LIFE = Math.max(400, 800 - (map - 1) * 50); // how long a tile stays
  const BOMB_CHANCE = Math.min(0.5, 0.32 + (map - 1) * 0.02);
  const COLS = map >= 6 ? 4 : 3;
  const CELLS = COLS * COLS;

  const startRef = useRef(performance.now());
  const doneRef = useRef(false);
  const idRef = useRef(0);
  const caughtRef = useRef(0);
  const [tiles, setTiles] = useState({}); // cell -> {id, kind}
  const [caught, setCaught] = useState(0);
  const [boom, setBoom] = useState(null);
  const timers = usePausableTimers(paused);
  useShiftOnResume(paused, startRef);
  const spawnedOnce = useRef(false);

  const finish = (pass, why = "") => {
    if (doneRef.current) return;
    doneRef.current = true;
    onDone(pass, performance.now() - startRef.current, why);
  };

  const timer = useCountdown(TOTAL, () => finish(false, t3(lang, "l5FailTime")), !paused, 0, boost);

  useEffect(() => {
    const spawn = () => {
      if (doneRef.current) return;
      setTiles((prev) => {
        const empty = Array.from({ length: CELLS }, (_, i) => i).filter((i) => !prev[i]);
        if (!empty.length) return prev;
        const cell = empty[Math.floor(rng() * empty.length)];
        const kind = rng() < Math.min(0.6, BOMB_CHANCE + caughtRef.current * 0.004) ? "bomb" : "star";
        const id = ++idRef.current;
        timers.later(LIFE, () => {
          setTiles((p) => (p[cell]?.id === id ? { ...p, [cell]: undefined } : p));
        });
        return { ...prev, [cell]: { id, kind } };
      });
    };
    if (paused) return undefined; // no spawns while paused; tile life freezes via timers
    if (!spawnedOnce.current) { spawnedOnce.current = true; spawn(); }
    const speed = Math.max(200, SPAWN - caught * 22); // faster with every star
    const iv = window.setInterval(spawn, speed);
    return () => window.clearInterval(iv);
  }, [caught, paused]);

  const tap = (cell) => {
    if (paused || doneRef.current || inMountGrace(startRef)) return;
    const tile = tiles[cell];
    if (!tile) return;
    if (tile.kind === "bomb") {
      setBoom(cell);
      playTone("bomb", soundOn);
      finish(false, t3(lang, "l5FailBomb"));
      return;
    }
    playTone("star", soundOn);
    setTiles((p) => ({ ...p, [cell]: undefined }));
    const next = caught + 1;
    caughtRef.current = next;
    setCaught(next);
    if (next >= NEED) finish(true);
  };

  return (
    <LevelFrame prompt={t3(lang, "catchStars")} sub={t3(lang, "l5Sub").replace("{n}", NEED)}>
      <div className="mb-2 flex shrink-0 items-center justify-between text-base font-bold uppercase tracking-wider text-white/80">
        <span>⭐ {caught} / {NEED}</span>
      </div>
      <TimerBar timer={timer} className="mb-3" />
      <div className="mx-auto grid w-[min(100%,48dvh)] gap-2" style={{ gridTemplateColumns: `repeat(${COLS}, minmax(0,1fr))` }}>
        {Array.from({ length: CELLS }, (_, cell) => {
          const tile = tiles[cell];
          return (
            <button
              key={cell}
              data-kbd
              {...(cell < 9 ? { "aria-keyshortcuts": String(cell + 1) } : {})}
              onClick={() => tap(cell)}
              aria-label={tile ? t3(lang, tile.kind) : t3(lang, "empty")}
              className={cn(
                "flex aspect-square items-center justify-center rounded-2xl border text-[clamp(1.8rem,7dvh,3rem)] transition-transform active:scale-90",
                boom === cell
                  ? "border-rose-500 bg-rose-500/40"
                  : tile?.kind === "star"
                    ? "border-amber-300/60 bg-amber-300/15 shadow-[0_0_18px_rgba(252,211,77,0.35)]"
                    : tile?.kind === "bomb"
                      ? "border-rose-500/50 bg-rose-500/10"
                      : "border-white/10 bg-white/[0.03]",
              )}
            >
              {tile ? (tile.kind === "star" ? "⭐" : "💣") : ""}
            </button>
          );
        })}
      </div>
    </LevelFrame>
  );
}
