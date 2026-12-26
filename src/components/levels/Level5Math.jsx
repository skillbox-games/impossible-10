import { useMemo, useRef, useState } from "react";
import { LevelFrame, TimerBar, useCountdown } from "./shared";
import { shuffle } from "@/lib/gameLogic";
import { cn } from "@/lib/utils";



function makeQuestion(rng) {
  const mult = rng() < 0.55;
  const a = mult ? 6 + Math.floor(rng() * 8) : 27 + Math.floor(rng() * 172);
  const b = mult ? 6 + Math.floor(rng() * 8) : 27 + Math.floor(rng() * 172);
  const answer = mult ? a * b : a + b;
  const set = new Set([answer]);
  while (set.size < 4) {
    const cand = answer + (1 + Math.floor(rng() * 6)) * (rng() < 0.5 ? -1 : 1);
    if (cand > 0) set.add(cand);
  }
  return { text: `${a} ${mult ? "×" : "+"} ${b}`, answer, choices: shuffle(rng, [...set]) };
}

export default function Level5Math({ rng, onDone, boost, map = 1 }) {
  const PER_QUESTION = Math.max(950, 2200 - (map - 1) * 140);
  const QUESTIONS = Math.min(9, 5 + Math.floor((map - 1) / 2));
  const startRef = useRef(performance.now());
  const doneRef = useRef(false);
  const questions = useMemo(() => Array.from({ length: QUESTIONS }, () => makeQuestion(rng)), []);
  const [index, setIndex] = useState(0);
  const [wrong, setWrong] = useState(null);

  const q = questions[index];

  const finish = (pass, why = "") => {
    if (doneRef.current) return;
    doneRef.current = true;
    onDone(pass, performance.now() - startRef.current, why);
  };

  const remaining = useCountdown(
    PER_QUESTION,
    () => finish(false, `Time ran out on ${q.text} — the answer was ${q.answer}.`),
    true,
    index,
    boost,
  );

  const answer = (value) => {
    if (doneRef.current) return;
    if (value === q.answer) {
      if (index === questions.length - 1) return finish(true);
      setIndex((i) => i + 1);
    } else {
      setWrong(value);
      finish(false, `${q.text} = ${q.answer}, not ${value}.`);
    }
  };

  return (
    <LevelFrame prompt="Solve it. Fast." sub={`${(PER_QUESTION/1000).toFixed(1)} seconds each. ${QUESTIONS} questions. No calculator.`}>
      <div className="mb-4 flex items-center justify-between text-sm font-bold uppercase tracking-[0.18em] text-white/40">
        <span>
          Question {index + 1} / {questions.length}
        </span>
        <span className="font-mono text-emerald-400">{(remaining / 1000).toFixed(1)}s</span>
      </div>
      <TimerBar remaining={remaining} total={PER_QUESTION} className="mb-6" />

      <div className="mb-6 flex h-24 items-center justify-center rounded-2xl border border-white/10 bg-white/[0.03]">
        <span className="font-heading text-4xl text-white tabular-nums">{q.text}</span>
      </div>

      <div className="grid grid-cols-2 gap-3">
        {q.choices.map((c) => (
          <button
            key={c}
            onClick={() => answer(c)}
            className={cn(
              "font-heading h-16 rounded-xl border text-2xl tabular-nums transition-all active:scale-95",
              wrong === c
                ? "border-rose-500 bg-rose-500/20 text-rose-300"
                : "border-white/15 bg-white/[0.05] text-white hover:border-emerald-400/50",
            )}
          >
            {c}
          </button>
        ))}
      </div>
    </LevelFrame>
  );
}