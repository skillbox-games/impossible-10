import { useEffect, useRef, useState } from "react";
import { LevelFrame, TimerBar, useCountdown } from "./shared";
import { playTone } from "@/lib/sound";
import { cn } from "@/lib/utils";
import { useLang } from "@/lib/i18n";
import { t3 } from "@/lib/i18n3";

// Catch the Star — tap ⭐, never tap 💣. Kid-friendly reflex, no math.
export default function Level5StarCatch({ rng, onDone, boost, map = 1, soundOn = true }) {
  const lang = useLang();
  const NEED = Math.min(24, 10 + (map - 1) * 2); // stars to catch
  const TOTAL = Math.max(8000, 13000 - (map - 1) * 600);
  const SPAWN = Math.max(300, 620 - (map - 1) * 38); // ms between spawns
  const LIFE = Math.max(480, 950 - (map - 1) * 55); // how long a tile stays
  const BOMB_CHANCE = Math.min(0.55, 0.3 + (map - 1) * 0.03);
  const COLS = map >= 6 ? 4 : 3;
  const CELLS = COLS * COLS;

  const startRef = useRef(performance.now());
  const doneRef = useRef(false);
  const idRef = useRef(0);
  const caughtRef = useRef(0);
  const [tiles, setTiles] = useState({}); // cell -> {id, kind}
  const [caught, setCaught] = useState(0);
  const [boom, setBoom] = useState(null);

  const finish = (pass, why = "") => {
    if (doneRef.current) return;
    doneRef.current = true;
    onDone(pass, performance.now() - startRef.current, why);
  };

  const remaining = useCountdown(TOTAL, () => finish(false, t3(lang, "l5FailTime")), true, 0, boost);

  useEffect(() => {
    const spawn = () => {
      if (doneRef.current) return;
      setTiles((prev) => {
        const empty = Array.from({ length: CELLS }, (_, i) => i).filter((i) => !prev[i]);
        if (!empty.length) return prev;
        const cell = empty[Math.floor(rng() * empty.length)];
        const kind = rng() < Math.min(0.6, BOMB_CHANCE + caughtRef.current * 0.012) ? "bomb" : "star";
        const id = ++idRef.current;
        window.setTimeout(() => {
          setTiles((p) => (p[cell]?.id === id ? { ...p, [cell]: undefined } : p));
        }, LIFE);
        return { ...prev, [cell]: { id, kind } };
      });
    };
    spawn();
    const speed = Math.max(220, SPAWN - caught * 22); // faster with every star
    const iv = window.setInterval(spawn, speed);
    return () => window.clearInterval(iv);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [caught]);

  const tap = (cell) => {
    if (doneRef.current) return;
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
      <div className="mb-3 flex items-center justify-between text-base font-bold uppercase tracking-wider text-white/50">
        <span>⭐ {caught} / {NEED}</span>
        <span className="font-mono text-emerald-400">{(remaining / 1000).toFixed(0)}s</span>
      </div>
      <TimerBar remaining={remaining} total={TOTAL} className="mb-4" />
      <div className="grid gap-2" style={{ gridTemplateColumns: `repeat(${COLS}, minmax(0,1fr))` }}>
        {Array.from({ length: CELLS }, (_, cell) => {
          const tile = tiles[cell];
          return (
            <button
              key={cell}
              onClick={() => tap(cell)}
              aria-label={tile ? t3(lang, tile.kind) : t3(lang, "empty")}
              className={cn(
                "flex aspect-square items-center justify-center rounded-2xl border text-4xl transition-all active:scale-90 sm:text-5xl",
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
