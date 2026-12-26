import { useMemo, useRef, useState } from "react";
import { LevelFrame, TimerBar, useCountdown } from "./shared";
import { STROOP_COLORS } from "@/lib/gameData";
import { shuffle } from "@/lib/gameLogic";
import { cn } from "@/lib/utils";
import { useLang } from "@/lib/i18n";
import { t3 } from "@/lib/i18n3";


const DECOYS = [0, 1, 2, 3, 4]; // indices into t3 decoy0..decoy4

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
  const lang = useLang();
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

  const timer = useCountdown(
    TOTAL,
    () => finish(false, t3(lang, "l10FailTime").replace("{x}", count).replace("{y}", NEEDED)),
    true,
    0,
    boost,
  );

  const pickColor = (color) => {
    if (doneRef.current) return;
    if (color.name !== q.ink.name) {
      setHit(color.name);
      return finish(false, t3(lang, "l10FailWrong").replace("{x}", t3(lang, `color${color.name}`)).replace("{y}", t3(lang, `color${q.ink.name}`)));
    }
    const next = count + 1;
    if (next >= NEEDED) return finish(true);
    setCount(next);
    setQ(nextQuestion(rng));
  };

  const tapDecoy = (label) => {
    if (doneRef.current) return;
    setHit(label);
    finish(false, t3(lang, "l10FailDecoy").replace("{x}", t3(lang, `decoy${label}`)));
  };

  return (
    <LevelFrame prompt={t3(lang, "tapInk")} sub={t3(lang, "l10Sub").replace("{n}", NEEDED).replace("{s}", (TOTAL / 1000).toFixed(0))}>
      <div className="mb-1 flex shrink-0 items-center justify-between text-sm font-bold uppercase tracking-[0.18em] text-rose-300/80">
        <span>{t3(lang, "bossIntegrity")}</span>
      </div>
      <TimerBar timer={timer} className="mb-3" />

      <div className="mb-3 flex justify-center gap-1">
        {Array.from({ length: NEEDED }).map((_, i) => (
          <span
            key={i}
            className={cn(
              "h-2 min-w-0 max-w-9 flex-1 rounded-full transition-colors",
              i < count ? "bg-rose-400" : "bg-white/15",
            )}
          />
        ))}
      </div>

      <div className="mb-3 flex h-[clamp(3.8rem,13dvh,7rem)] shrink-0 items-center justify-center rounded-2xl border border-rose-500/25 bg-rose-500/[0.06]">
        <span
          className="font-heading text-[clamp(2.2rem,8dvh,3.2rem)] uppercase leading-none neon-text-soft"
          style={{ color: q.ink.hex }}
        >
          {t3(lang, `color${q.word.name}`)}
        </span>
      </div>

      <div className="grid grid-cols-2 gap-2">
        {q.options.map((c) => (
          <button
            key={c.name}
            onClick={() => pickColor(c)}
            className={cn(
              "font-heading h-[clamp(2.5rem,7dvh,3.5rem)] rounded-xl border-2 bg-white/[0.04] text-sm transition-transform active:scale-95",
              hit === c.name && "animate-shake opacity-60",
            )}
            style={{ borderColor: c.hex, color: c.hex }}
          >
            {t3(lang, `color${c.name}`)}
          </button>
        ))}
      </div>

      <div className="mt-2.5 grid grid-cols-2 gap-2">
        {decoys.map((d) => (
          <button
            key={d}
            onClick={() => tapDecoy(d)}
            className="font-heading h-[clamp(2.1rem,6dvh,2.75rem)] rounded-xl border border-dashed border-amber-400/40 bg-amber-400/[0.07] text-sm uppercase tracking-wider text-amber-300/80 transition-transform active:scale-95"
          >
            {t3(lang, `decoy${d}`)}
          </button>
        ))}
      </div>
    </LevelFrame>
  );
}