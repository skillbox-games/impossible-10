import { useEffect, useMemo, useRef, useState } from "react";
import { LevelFrame, TimerBar, useCountdown, usePausableTimers, useShiftOnResume } from "./shared";
import { SHAPES } from "@/lib/gameData";
import { shuffle } from "@/lib/gameLogic";
import { cn } from "@/lib/utils";
import { useLang } from "@/lib/i18n";
import { t3 } from "@/lib/i18n3";



export default function Level4MissingShape({ rng, onDone, boost, hint, map = 1, paused = false }) {
  const lang = useLang();
  const TOTAL = Math.max(2600, 4500 - (map - 1) * 260);
  const SHOW = Math.max(700, 1200 - (map - 1) * 70); // 6 shapes must actually be seeable
  const startRef = useRef(performance.now());
  const doneRef = useRef(false);
  const [phase, setPhase] = useState("show");

  const shown = useMemo(() => shuffle(rng, SHAPES).slice(0, 6), []);
  // Random pick of the 2 unshown shapes — taking [0] biased the answer
  // toward early-list shapes (circle was ALWAYS the answer when absent).
  const missing = useMemo(() => {
    const unshown = SHAPES.filter((s) => !shown.includes(s));
    return unshown[Math.floor(rng() * unshown.length)];
  }, [shown]);
  const options = useMemo(() => {
    const decoys = shuffle(rng, shown).slice(0, 5);
    return shuffle(rng, [missing, ...decoys]);
  }, [missing, shown]);

  // Memorize window freezes under the opaque overlay (see Level3).
  const timers = usePausableTimers(paused);
  useShiftOnResume(paused, startRef);
  useEffect(() => {
    const t = timers.later(SHOW, () => setPhase("guess"));
    return () => timers.clear(t);
  }, []);

  const finish = (pass, why = "") => {
    if (doneRef.current) return;
    doneRef.current = true;
    onDone(pass, performance.now() - startRef.current, why);
  };

  const timer = useCountdown(
    TOTAL,
    () => finish(false, t3(lang, "l4FailTime").replace("{x}", missing.glyph)),
    phase === "guess" && !paused,
    0,
    boost,
  );

  return (
    <LevelFrame
      prompt={phase === "show" ? t3(lang, "watchClosely") : t3(lang, "whichShape")}
      sub={phase === "show" ? t3(lang, "l4SubShow") : t3(lang, "l4SubGuess").replace("{s}", (TOTAL / 1000).toFixed(0))}
    >
      {phase === "show" ? (
        <div className="flex flex-wrap justify-center gap-2">
          {shown.map((s, i) => (
            <span
              key={s.id}
              className="animate-pop-in flex h-[clamp(3rem,9dvh,3.5rem)] w-[clamp(3rem,13vw,3.5rem)] items-center justify-center rounded-xl border border-cyan-400/40 bg-cyan-400/10 text-2xl text-cyan-300"
              style={{ animationDelay: `${i * 45}ms` }} // last shape in by 225ms, well inside SHOW
            >
              {s.glyph}
            </span>
          ))}
        </div>
      ) : (
        <>
          <TimerBar timer={timer} className="mb-2" />
          {hint > 0 && (
            <p className="mb-3 text-center text-sm font-bold uppercase tracking-wider text-amber-300">
              {t3(lang, "hintWasnt").replace("{x}", options.find((o) => o.id !== missing.id)?.glyph)}
            </p>
          )}
          <div className="grid grid-cols-2 gap-2.5">
            {options.map((s, i) => (
              <button
                key={s.id}
                data-kbd
                aria-keyshortcuts={String(i + 1)}
                aria-label={`${s.glyph} ${i + 1}`}
                onClick={() => { if (!paused) finish(
                    s.id === missing.id,
                    s.id === missing.id ? "" : t3(lang, "l4FailWrong").replace("{x}", missing.glyph).replace("{y}", s.glyph),
                  ); } }
                className={cn(
                  "font-heading flex h-[clamp(4rem,13.5dvh,6rem)] items-center justify-center rounded-2xl border border-white/15 bg-white/[0.05]",
                  "text-3xl text-white transition-transform active:scale-95 hover:border-cyan-400/50",
                )}
              >
                {s.glyph}
              </button>
            ))}
          </div>
        </>
      )}
    </LevelFrame>
  );
}