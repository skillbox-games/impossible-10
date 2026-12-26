import { useRef, useState } from "react";
import { LevelFrame, TimerBar, useCountdown } from "./shared";
import { STROOP_COLORS } from "@/lib/gameData";
import { shuffle } from "@/lib/gameLogic";
import { cn } from "@/lib/utils";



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

export default function Level2Stroop({ rng, onDone, boost, map = 1 }) {
  const TOTAL = Math.max(5500, 12000 - (map - 1) * 750);
  const NEEDED = Math.min(9, 5 + Math.floor((map - 1) / 2));
  const startRef = useRef(performance.now());
  const doneRef = useRef(false);
  const [streak, setStreak] = useState(0);
  const [q, setQ] = useState(() => nextQuestion(rng));
  const [wrongFlash, setWrongFlash] = useState(false);

  const finish = (pass, why = "") => {
    if (doneRef.current) return;
    doneRef.current = true;
    onDone(pass, performance.now() - startRef.current, why);
  };

  const remaining = useCountdown(
    TOTAL,
    () =>
      finish(
        false,
        `Time ran out at ${streak}/${NEEDED} in a row. The trap: answer with the INK color, never the word.`,
      ),
    true,
    0,
    boost,
  );

  const pick = (color) => {
    if (doneRef.current) return;
    if (color.name === q.ink.name) {
      const next = streak + 1;
      if (next >= NEEDED) return finish(true);
      setStreak(next);
      setQ(nextQuestion(rng));
    } else {
      setStreak(0);
      setWrongFlash(true);
      window.setTimeout(() => setWrongFlash(false), 220);
      setQ(nextQuestion(rng));
    }
  };

  return (
    <LevelFrame prompt="Tap the INK color" sub={`Not the word. The ink. ${NEEDED} in a row. ${(TOTAL/1000).toFixed(0)} seconds.`}>
    <TimerBar remaining={remaining} total={TOTAL} className="mb-6" />
      <div className="flex items-center justify-center gap-1.5">
        {Array.from({length:NEEDED}).map((i) => (
          <span
            key={i}
            className={cn(
              "h-2 w-8 rounded-full transition-colors",
              i < streak ? "bg-emerald-400" : "bg-white/15",
            )}
          />
        ))}
      </div>

      <div
        className={cn(
          "my-8 flex h-32 items-center justify-center rounded-2xl border transition-colors",
          wrongFlash ? "border-rose-500/70 bg-rose-500/10" : "border-white/10 bg-white/[0.03]",
        )}
      >
        <span
          className="font-heading text-5xl uppercase tracking-tight neon-text-soft"
          style={{ color: q.ink.hex }}
        >
          {q.word.name}
        </span>
      </div>

      <div className="grid grid-cols-2 gap-3">
        {q.options.map((c) => (
          <button
            key={c.name}
            onClick={() => pick(c)}
            className="font-heading h-16 rounded-xl border-2 bg-white/[0.04] text-sm transition-all active:scale-95"
            style={{ borderColor: c.hex, color: c.hex }}
          >
            {c.name}
          </button>
        ))}
      </div>
    </LevelFrame>
  );
}