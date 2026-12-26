import { useMemo, useRef, useState } from "react";
import { LevelFrame, TimerBar, useCountdown } from "./shared";
import { STROOP_COLORS } from "@/lib/gameData";
import { shuffle } from "@/lib/gameLogic";
import { cn } from "@/lib/utils";


const DECOYS = ["FREE POINTS", "SKIP LEVEL", "TAP FOR LIFE", "BONUS ×2", "INSTANT WIN"];

function nextQuestion(rng) {
  const wordIdx = Math.floor(rng() * 4);
  let inkIdx = Math.floor(rng() * 4);
  if (inkIdx === wordIdx) inkIdx = (inkIdx + 1 + Math.floor(rng() * 3)) % 4;
  return {
    word: STROOP_COLORS[wordIdx],
    ink: STROOP_COLORS[inkIdx],
    options: shuffle(rng, STROOP_COLORS),
  };
}

export default function Level10Boss({ rng, onDone, boost, map = 1 }) {
  const TOTAL = Math.max(9000, 20000 - (map - 1) * 1250);
  const NEEDED = Math.min(16, 8 + (map - 1));
  const startRef = useRef(performance.now());
  const doneRef = useRef(false);
  const [count, setCount] = useState(0);
  const [q, setQ] = useState(() => nextQuestion(rng));
  const [hit, setHit] = useState(null);

  const decoys = useMemo(() => shuffle(rng, DECOYS).slice(0, Math.min(5, 3 + Math.floor(map / 3))), []);

  const finish = (pass, why = "") => {
    if (doneRef.current) return;
    doneRef.current = true;
    onDone(pass, performance.now() - startRef.current, why);
  };

  const remaining = useCountdown(
    TOTAL,
    () => finish(false, `Time ran out at ${count}/${NEEDED}. The boss survives.`),
    true,
    0,
    boost,
  );

  const pickColor = (color) => {
    if (doneRef.current) return;
    if (color.name !== q.ink.name) {
      setHit(color.name);
      return finish(false, `You tapped ${color.name} — the ink was ${q.ink.name}.`);
    }
    const next = count + 1;
    if (next >= NEEDED) return finish(true);
    setCount(next);
    setQ(nextQuestion(rng));
  };

  const tapDecoy = (label) => {
    if (doneRef.current) return;
    setHit(label);
    finish(false, `“${label}” was a fake button. The boss only accepts the ink color.`);
  };

  return (
    <LevelFrame prompt="Tap the INK color" sub={`${NEEDED} correct. Ignore the fake buttons. ${(TOTAL/1000).toFixed(0)} seconds.`}>
      <div className="mb-2 flex items-center justify-between text-sm font-bold uppercase tracking-[0.18em] text-rose-300/80">
        <span>Boss integrity</span>
        <span className="font-mono text-white/70">{(remaining / 1000).toFixed(1)}s</span>
      </div>
      <TimerBar remaining={remaining} total={TOTAL} className="mb-5" />

      <div className="mb-4 flex justify-center gap-1.5">
        {Array.from({ length: NEEDED }).map((_, i) => (
          <span
            key={i}
            className={cn(
              "h-2 w-9 rounded-full transition-colors",
              i < count ? "bg-rose-400" : "bg-white/15",
            )}
          />
        ))}
      </div>

      <div className="mb-5 flex h-28 items-center justify-center rounded-2xl border border-rose-500/25 bg-rose-500/[0.06]">
        <span
          className="font-heading text-5xl uppercase neon-text-soft"
          style={{ color: q.ink.hex }}
        >
          {q.word.name}
        </span>
      </div>

      <div className="grid grid-cols-2 gap-2.5">
        {q.options.map((c) => (
          <button
            key={c.name}
            onClick={() => pickColor(c)}
            className={cn(
              "font-heading h-14 rounded-xl border-2 bg-white/[0.04] text-sm transition-all active:scale-95",
              hit === c.name && "animate-shake opacity-60",
            )}
            style={{ borderColor: c.hex, color: c.hex }}
          >
            {c.name}
          </button>
        ))}
      </div>

      <div className="mt-4 grid grid-cols-2 gap-2.5">
        {decoys.map((d) => (
          <button
            key={d}
            onClick={() => tapDecoy(d)}
            className="font-heading h-11 rounded-xl border border-dashed border-amber-400/40 bg-amber-400/[0.07] text-sm uppercase tracking-wider text-amber-300/80 transition-all active:scale-95"
          >
            {d}
          </button>
        ))}
      </div>
    </LevelFrame>
  );
}