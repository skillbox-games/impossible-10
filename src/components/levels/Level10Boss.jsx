import { useEffect, useRef, useState } from "react";
import { LevelFrame, TimerBar, useCountdown } from "./shared";
import { STROOP_COLORS } from "@/lib/gameData";
import { shuffle } from "@/lib/gameLogic";
import { cn } from "@/lib/utils";
import { useLang } from "@/lib/i18n";
import { t3 } from "@/lib/i18n3";

const DECOYS = [0, 1, 2, 3, 4];
// v14 FINAL BOSS — 3 phases, one mistake = death:
//  P1 tap INK ×10 · P2 tap WORD ×8 (rule flips!) · P3 rule flips EVERY question ×10, 1.6s each.
const PHASES = [10, 8, 10];
const NEEDED = PHASES.reduce((a, b) => a + b, 0);

function nextQuestion(rng, phase) {
  const wordIdx = Math.floor(rng() * 4);
  let inkIdx = Math.floor(rng() * 4);
  if (inkIdx === wordIdx) inkIdx = (inkIdx + 1 + Math.floor(rng() * 3)) % 4;
  const rule = phase === 0 ? "ink" : phase === 1 ? "word" : rng() < 0.5 ? "ink" : "word";
  return { word: STROOP_COLORS[wordIdx], ink: STROOP_COLORS[inkIdx], rule,
    options: shuffle(rng, STROOP_COLORS), decoys: shuffle(rng, DECOYS).slice(0, 4) };
}

export default function Level10Boss({ rng, onDone, boost, map = 1 }) {
  const lang = useLang();
  const TOTAL = Math.max(22000, 34000 - (map - 1) * 1400);
  const startRef = useRef(performance.now());
  const doneRef = useRef(false);
  const [count, setCount] = useState(0);
  const [q, setQ] = useState(() => nextQuestion(rng, 0));
  const [hit, setHit] = useState(null);
  const phase = count < PHASES[0] ? 0 : count < PHASES[0] + PHASES[1] ? 1 : 2;
  const finish = (pass, why = "") => {
    if (doneRef.current) return;
    doneRef.current = true;
    onDone(pass, performance.now() - startRef.current, why);
  };
  const timer = useCountdown(TOTAL, () => finish(false, t3(lang, "l10FailTime").replace("{x}", count).replace("{y}", NEEDED)), true, 0, boost);
  useEffect(() => {
    if (phase === 0) return;
    const ms = phase === 1 ? 2200 : 1600;
    const id = window.setTimeout(() => finish(false, t3(lang, "l10FailTime").replace("{x}", count).replace("{y}", NEEDED)), ms);
    return () => window.clearTimeout(id);
  }, [count]);
  const pickColor = (color) => {
    if (doneRef.current) return;
    const target = q.rule === "ink" ? q.ink : q.word;
    if (color.name !== target.name) {
      setHit(color.name);
      return finish(false, t3(lang, "l10FailWrong").replace("{x}", t3(lang, `color${color.name}`)).replace("{y}", t3(lang, `color${target.name}`)));
    }
    const next = count + 1;
    if (next >= NEEDED) return finish(true);
    const nextPhase = next < PHASES[0] ? 0 : next < PHASES[0] + PHASES[1] ? 1 : 2;
    setCount(next);
    setQ(nextQuestion(rng, nextPhase));
  };
  const tapDecoy = (label) => {
    if (doneRef.current) return;
    setHit(label);
    finish(false, t3(lang, "l10FailDecoy").replace("{x}", t3(lang, `decoy${label}`)));
  };
  return (
    <LevelFrame prompt={t3(lang, q.rule === "ink" ? "bossInk" : "bossWord")} sub={t3(lang, "l10Sub").replace("{n}", NEEDED).replace("{s}", (TOTAL / 1000).toFixed(0))}>
      <div className="mb-1 flex shrink-0 items-center justify-between text-sm font-bold uppercase tracking-[0.18em] text-rose-300/80">
        <span>{t3(lang, "bossIntegrity")}</span>
        <span className={cn("rounded-full px-2.5 py-0.5 text-white", phase === 2 ? "bg-rose-600 animate-pulse" : "bg-white/15")}>
          {t3(lang, "bossPhase").replace("{p}", phase + 1)} · {count}/{NEEDED}
        </span>
      </div>
      <TimerBar timer={timer} className="mb-2" />
      <div className="mb-2 flex justify-center gap-0.5">
        {Array.from({ length: NEEDED }).map((_, i) => (
          <span key={i} className={cn("h-2 min-w-0 flex-1 rounded-full transition-colors", i < count ? "bg-rose-400" : "bg-white/15")} />
        ))}
      </div>
      <div className={cn("mb-2 flex h-[clamp(3.4rem,11dvh,6rem)] shrink-0 items-center justify-center rounded-2xl border", q.rule === "ink" ? "border-rose-500/25 bg-rose-500/[0.06]" : "border-sky-400/40 bg-sky-400/[0.08]")}>
        <span className="font-heading text-[clamp(2rem,7.5dvh,3rem)] uppercase leading-none neon-text-soft" style={{ color: q.ink.hex }}>
          {t3(lang, `color${q.word.name}`)}
        </span>
      </div>
      <div className="grid grid-cols-2 gap-2">
        {q.options.map((c, i) => (
          <button key={c.name} data-kbd aria-keyshortcuts={String(i + 1)} onClick={() => pickColor(c)}
            className={cn("font-heading h-[clamp(2.4rem,6.5dvh,3.25rem)] rounded-xl border-2 bg-white/[0.04] text-sm transition-transform active:scale-95", hit === c.name && "animate-shake opacity-60")}
            style={{ borderColor: c.hex, color: c.hex }}>
            {t3(lang, `color${c.name}`)}
          </button>
        ))}
      </div>
      <div className="mt-2 grid grid-cols-2 gap-2">
        {q.decoys.map((d, i) => (
          <button key={d} data-kbd aria-keyshortcuts={String(q.options.length + i + 1)} onClick={() => tapDecoy(d)}
            className="font-heading h-[clamp(2rem,5.5dvh,2.6rem)] rounded-xl border border-dashed border-amber-400/40 bg-amber-400/[0.07] text-sm uppercase tracking-wider text-amber-300/80 transition-transform active:scale-95">
            {t3(lang, `decoy${d}`)}
          </button>
        ))}
      </div>
    </LevelFrame>
  );
}
