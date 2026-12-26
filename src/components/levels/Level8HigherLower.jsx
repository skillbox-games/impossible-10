import { useRef, useState } from "react";
import { LevelFrame } from "./shared";
import { HIGHER_LOWER_FACTS } from "@/lib/gameData";
import { cn } from "@/lib/utils";


const POOL = HIGHER_LOWER_FACTS.filter((f) => f.value >= 8);

function makeQuestion(rng, lastLabel, map = 1) {
  let fact = POOL[Math.floor(rng() * POOL.length)];
  let guard = 0;
  while (fact.label === lastLabel && guard++ < 6) {
    fact = POOL[Math.floor(rng() * POOL.length)];
  }
  const spread = Math.max(0.12, 0.5 - (map - 1) * 0.04); const factor = (1 - spread) + rng() * spread * 2;
  let threshold = Math.round(fact.value * factor);
  if (Math.abs(threshold - fact.value) < Math.max(1, fact.value * 0.08)) {
    threshold = Math.round(fact.value * (factor < 1 ? 0.82 : 1.22));
  }
  if (threshold === fact.value) threshold = Math.round(fact.value * 1.22);
  return { fact, threshold };
}

export default function Level8HigherLower({ rng, onDone, map = 1 }) {
  const NEEDED = Math.min(10, 6 + Math.floor((map - 1) / 2));
  const startRef = useRef(performance.now());
  const doneRef = useRef(false);
  const [streak, setStreak] = useState(0);
  const [q, setQ] = useState(() => makeQuestion(rng, null, map));
  const [reveal, setReveal] = useState(null);

  const finish = (pass, why = "") => {
    if (doneRef.current) return;
    doneRef.current = true;
    onDone(pass, performance.now() - startRef.current, why);
  };

  const answer = (saidHigher) => {
    if (reveal || doneRef.current) return;
    const actualHigher = q.fact.value > q.threshold;
    const correct = actualHigher === saidHigher;
    setReveal({ correct, actualHigher });

    window.setTimeout(() => {
      if (!correct)
        return finish(
          false,
          `${q.fact.label} is ${q.fact.display(q.fact.value)} — you said ${saidHigher ? "higher" : "lower"} than ${q.fact.display(q.threshold)}.`,
        );
      const next = streak + 1;
      if (next >= NEEDED) return finish(true);
      setStreak(next);
      setReveal(null);
      setQ(makeQuestion(rng, q.fact.label, map));
    }, 1100);
  };

  return (
    <LevelFrame prompt="Higher or Lower?" sub={`${NEEDED} correct in a row. No timer. No mercy.`}>
      <div className="mb-6 flex justify-center gap-1.5">
        {Array.from({ length: NEEDED }).map((_, i) => (
          <span
            key={i}
            className={cn(
              "h-2 w-10 rounded-full transition-colors",
              i < streak ? "bg-fuchsia-400" : "bg-white/15",
            )}
          />
        ))}
      </div>

      <div className="rounded-2xl border border-white/10 bg-white/[0.03] p-6 text-center">
        <p className="text-xs font-bold uppercase tracking-[0.2em] text-white/40">
          {q.fact.label}
        </p>
        <p className="font-heading mt-3 text-3xl text-white">
          Is it higher or lower than{" "}
          <span className="text-fuchsia-300">{q.fact.display(q.threshold)}</span>?
        </p>

        <div className="mt-6 grid grid-cols-2 gap-3">
          <button
            onClick={() => answer(true)}
            disabled={!!reveal}
            className="font-heading h-16 rounded-xl border border-emerald-400/40 bg-emerald-400/10 text-lg text-emerald-300 transition-all active:scale-95 disabled:opacity-50"
          >
            HIGHER ↑
          </button>
          <button
            onClick={() => answer(false)}
            disabled={!!reveal}
            className="font-heading h-16 rounded-xl border border-rose-400/40 bg-rose-400/10 text-lg text-rose-300 transition-all active:scale-95 disabled:opacity-50"
          >
            LOWER ↓
          </button>
        </div>

        <div className="mt-5 h-10">
          {reveal && (
            <p
              className={cn(
                "animate-pop-in font-heading text-lg",
                reveal.correct ? "text-emerald-300" : "text-rose-400",
              )}
            >
              {reveal.correct ? "Correct — " : "Nope — "}
              {q.fact.display(q.fact.value)}
            </p>
          )}
        </div>
      </div>
    </LevelFrame>
  );
}