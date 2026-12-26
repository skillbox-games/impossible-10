import { useRef, useState } from "react";
import { LevelFrame, TimerBar, useCountdown, inMountGrace, usePausableTimers, useShiftOnResume } from "./shared";
import { STROOP_COLORS } from "@/lib/gameData";
import { shuffle } from "@/lib/gameLogic";
import { cn } from "@/lib/utils";
import { useLang } from "@/lib/i18n";
import { t3 } from "@/lib/i18n3";
import { fr } from "@/lib/firstRun";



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

export default function Level2Stroop({ rng, onDone, boost, map = 1, firstRun = false, paused = false }) {
  const lang = useLang();
  const TOTAL = Math.max(6500, 9000 - (map - 1) * 350); // >=~590ms/answer on Map 10 (wrong tap resets the streak)
  const NEEDED = Math.min(11, 7 + Math.floor((map - 1) / 2));
  const startRef = useRef(performance.now());
  const doneRef = useRef(false);
  const [streak, setStreak] = useState(0);
  const [q, setQ] = useState(() => nextQuestion(rng));
  const [wrongFlash, setWrongFlash] = useState(false);
  const timers = usePausableTimers(paused);
  useShiftOnResume(paused, startRef);

  const finish = (pass, why = "") => {
    if (doneRef.current) return;
    doneRef.current = true;
    onDone(pass, performance.now() - startRef.current, why);
  };

  const timer = useCountdown(
    TOTAL,
    () =>
      finish(
        false,
        t3(lang, "l2Fail").replace("{x}", streak).replace("{y}", NEEDED),
      ),
    !paused,
    0,
    boost,
  );

  const pick = (color) => {
    if (paused || inMountGrace(startRef)) return;
    if (doneRef.current) return;
    if (color.name === q.ink.name) {
      const next = streak + 1;
      if (next >= NEEDED) return finish(true);
      setStreak(next);
      setQ(nextQuestion(rng));
    } else {
      setStreak(0);
      setWrongFlash(true);
      timers.later(220, () => setWrongFlash(false));
      setQ(nextQuestion(rng));
    }
  };

  return (
    <LevelFrame prompt={t3(lang, "tapInk")} sub={t3(lang, "l2Sub").replace("{n}", NEEDED).replace("{s}", (TOTAL / 1000).toFixed(0))} coach={firstRun && streak === 0 ? `${fr(lang, "coach")}: ${fr(lang, "tip2")}` : undefined}>
    <TimerBar timer={timer} className="mb-3" />
      <div className="flex items-center justify-center gap-1.5">
        {Array.from({length:NEEDED}).map((_, i) => (
          <span
            key={i}
            className={cn(
              "h-3 min-w-0 max-w-10 flex-1 rounded-full border border-white/60 transition-colors",
              i < streak ? "bg-emerald-400" : "bg-white/15",
            )}
          />
        ))}
      </div>

      <div
        className={cn(
          "my-4 flex h-[clamp(6.5rem,19dvh,10rem)] shrink-0 items-center justify-center rounded-3xl border-4 border-white bg-indigo-950/80 shadow-[0_8px_0_rgba(30,27,75,.5)] transition-colors",
          wrongFlash ? "border-rose-500/70 bg-rose-500/10" : "border-white/10 bg-white/[0.03]",
        )}
      >
        <span
          className="font-heading text-[clamp(3rem,11dvh,5.5rem)] font-black uppercase leading-none tracking-tight"
          style={{ color: q.ink.hex, WebkitTextStroke: "3px rgba(255,255,255,.9)", textShadow: "0 5px 0 rgba(0,0,0,.45)" }}
        >
          {t3(lang, `color${q.word.name}`)}
        </span>
      </div>

      <div className="grid grid-cols-2 gap-2.5">
        {q.options.map((c, i) => (
          <button
            key={c.name}
            data-kbd
            aria-keyshortcuts={String(i + 1)}
            onClick={() => pick(c)}
            className="font-heading h-[clamp(3.5rem,9.5dvh,4.25rem)] rounded-2xl border-4 border-white text-[clamp(1.15rem,3.4dvh,1.5rem)] font-black uppercase tracking-wide shadow-[0_6px_0_rgba(30,27,75,.55)] transition-transform active:translate-y-1 active:scale-95"
            style={{ background: c.hex, color: c.name === "RED" ? "#ffffff" : "#1e1b4b", textShadow: "0 2px 0 rgba(0,0,0,.35)" }}
          >
            {t3(lang, `color${c.name}`)}
          </button>
        ))}
      </div>
    </LevelFrame>
  );
}