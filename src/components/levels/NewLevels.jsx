import { useEffect, useMemo, useRef, useState } from "react";
import { LevelFrame, TimerBar, inMountGrace, useCountdown, useTimers } from "./shared";
import { shuffle } from "@/lib/gameLogic";
import { cn } from "@/lib/utils";
import { useLang } from "@/lib/i18n";
import { t5 } from "@/lib/i18n5";
import { playTone } from "@/lib/sound";

// v45 new mini-games (owner: every map different). Each replaces a
// classic trap in specific map slots (see lib/mapTwists SLOT_GAMES):
//   TapOrder    Cryo L4 / Abyss L4 — tap numbers in order, 1 wrong = death
//   PatternEcho Void L3 / Golden L3 — watch pads, repeat the pattern
//   ArrowRush   Desert L6 / Glitch L6 / Impossible L6 — arrow direction,
//               Glitch+Impossible rounds can FLIP (tap the opposite way)

function useFinish(onDone) {
  const startRef = useRef(performance.now());
  const doneRef = useRef(false);
  const finish = (pass, why = "") => {
    if (doneRef.current) return;
    doneRef.current = true;
    onDone(pass, performance.now() - startRef.current, why);
  };
  return { startRef, doneRef, finish };
}

export function LevelTapOrder({ rng, onDone, boost = 0, map = 3, soundOn = true }) {
  const lang = useLang();
  const COUNT = map >= 8 ? 12 : 9;
  const TOTAL = map >= 8 ? 13000 : 15000;
  const { startRef, finish } = useFinish(onDone);
  const [next, setNext] = useState(1);
  const cells = useMemo(
    () => shuffle(rng, Array.from({ length: COUNT }, (_, i) => i + 1)),
    [],
  );
  const timer = useCountdown(TOTAL, () => finish(false, t5(lang, "tapOrderFail")), true, 0, boost);
  const tap = (n) => {
    if (inMountGrace(startRef) || n < next) return;
    if (n !== next) { playTone("fail", soundOn); finish(false, t5(lang, "tapOrderFail")); return; }
    playTone("pop", soundOn, n);
    if (n >= COUNT) finish(true);
    else setNext(n + 1);
  };
  return (
    <LevelFrame prompt={`🧊 ${t5(lang, "tapOrderPrompt")}`} sub={`${next} / ${COUNT}`}>
      <TimerBar timer={timer} className="mb-3" />
      <div className="grid grid-cols-3 gap-2.5" dir="ltr">
        {cells.map((n) => (
          <button key={n} data-kbd onClick={() => tap(n)} disabled={n < next}
            className={cn(
              "font-heading h-[clamp(3.4rem,10dvh,4.6rem)] rounded-2xl border-4 text-[clamp(1.4rem,4dvh,2rem)] font-black shadow-[0_6px_0_rgba(30,27,75,.55)] transition-transform active:scale-95",
              n < next
                ? "border-emerald-200 bg-emerald-500 text-white opacity-70"
                : "border-white bg-sky-400/80 text-indigo-950",
            )}>
            {n < next ? "✓" : n}
          </button>
        ))}
      </div>
    </LevelFrame>
  );
}

const PADS = [
  { glyph: "▲", cls: "border-sky-200 bg-sky-500 text-white" },
  { glyph: "●", cls: "border-amber-200 bg-amber-400 text-indigo-950" },
  { glyph: "■", cls: "border-fuchsia-200 bg-fuchsia-500 text-indigo-950" },
  { glyph: "★", cls: "border-emerald-200 bg-emerald-500 text-white" },
];

export function LevelPatternEcho({ rng, onDone, boost = 0, map = 5, soundOn = true }) {
  const lang = useLang();
  const LEN = map >= 9 ? 7 : 6;
  const { startRef, finish } = useFinish(onDone);
  const timers = useTimers();
  const seq = useMemo(() => {
    const out = [];
    while (out.length < LEN) {
      const p = Math.floor(rng() * PADS.length);
      if (out[out.length - 1] !== p) out.push(p);
    }
    return out;
  }, []);
  const [phase, setPhase] = useState("watch"); // watch -> repeat
  const [lit, setLit] = useState(-1);
  const [pos, setPos] = useState(0);
  useEffect(() => {
    const ids = [];
    seq.forEach((pad, i) => {
      ids.push(timers.later(650 + i * 620, () => { setLit(pad); playTone("pop", soundOn, i + 2); }));
      ids.push(timers.later(650 + i * 620 + 420, () => setLit(-1)));
    });
    ids.push(timers.later(650 + seq.length * 620 + 250, () => setPhase("repeat")));
    return () => ids.forEach((id) => timers.clear(id));
  }, []);
  const timer = useCountdown(24000, () => finish(false, t5(lang, "patternFail")), phase === "repeat", 0, boost);
  const tap = (pad) => {
    if (phase !== "repeat" || inMountGrace(startRef)) return;
    if (pad !== seq[pos]) { playTone("fail", soundOn); finish(false, t5(lang, "patternFail")); return; }
    playTone("pop", soundOn, pos + 2);
    setLit(pad);
    timers.later(220, () => setLit(-1));
    if (pos + 1 >= seq.length) finish(true);
    else setPos(pos + 1);
  };
  return (
    <LevelFrame
      prompt={phase === "watch" ? `👀 ${t5(lang, "patternWatch")}` : `🛰️ ${t5(lang, "patternRepeat")}`}
      sub={`${pos} / ${seq.length}`}>
      <div className="mb-3 flex h-[clamp(2.6rem,7dvh,3.4rem)] shrink-0 items-start">
        {phase === "repeat" && <TimerBar timer={timer} />}
      </div>
      <div className="grid grid-cols-2 gap-3" dir="ltr">
        {PADS.map((pad, i) => (
          <button key={pad.glyph} data-kbd onClick={() => tap(i)} disabled={phase !== "repeat"}
            className={cn(
              "h-[clamp(5.5rem,17dvh,8rem)] rounded-3xl border-4 text-[clamp(2.4rem,8dvh,3.6rem)] font-black shadow-[0_7px_0_rgba(30,27,75,.55)] transition-all active:scale-95",
              pad.cls,
              lit === i ? "scale-105 brightness-150 ring-4 ring-white" : "opacity-85",
            )}>
            {pad.glyph}
          </button>
        ))}
      </div>
    </LevelFrame>
  );
}

const DIRS = [
  { id: "up", arrow: "⬆️", cls: "col-start-2 row-start-1" },
  { id: "left", arrow: "⬅️", cls: "col-start-1 row-start-2" },
  { id: "right", arrow: "➡️", cls: "col-start-3 row-start-2" },
  { id: "down", arrow: "⬇️", cls: "col-start-2 row-start-3" },
];
const OPPOSITE = { up: "down", down: "up", left: "right", right: "left" };

export function LevelArrowRush({ rng, onDone, boost = 0, map = 4, soundOn = true }) {
  const lang = useLang();
  const ROUNDS = map >= 10 ? 12 : map >= 7 ? 10 : 8;
  const PER = map >= 10 ? 1150 : map >= 7 ? 1350 : 1650;
  const { startRef, finish } = useFinish(onDone);
  const rounds = useMemo(
    () => Array.from({ length: ROUNDS }, (_, i) => ({
      dir: DIRS[Math.floor(rng() * 4)].id,
      // Glitch/Impossible: from round 4 some arrows are FLIPPED.
      flip: map >= 7 && i >= 3 && rng() < 0.4,
    })),
    [],
  );
  const [round, setRound] = useState(0);
  const cur = rounds[Math.min(round, ROUNDS - 1)];
  const timer = useCountdown(ROUNDS * PER, () => finish(false, t5(lang, "arrowFail")), true, 0, boost);
  const tap = (id) => {
    if (inMountGrace(startRef)) return;
    const want = cur.flip ? OPPOSITE[cur.dir] : cur.dir;
    if (id !== want) { playTone("fail", soundOn); finish(false, t5(lang, "arrowFail")); return; }
    playTone("pop", soundOn, round);
    if (round + 1 >= ROUNDS) finish(true);
    else setRound(round + 1);
  };
  const shown = DIRS.find((d) => d.id === cur.dir);
  return (
    <LevelFrame
      prompt={cur.flip ? t5(lang, "arrowFlip") : `🏹 ${t5(lang, "arrowPrompt")}`}
      sub={`${round} / ${ROUNDS}`}>
      <TimerBar timer={timer} className="mb-2" />
      <div className={cn(
        "mx-auto mb-3 grid h-[clamp(5rem,15dvh,7rem)] w-[clamp(5rem,15dvh,7rem)] shrink-0 place-items-center rounded-3xl border-4 text-[clamp(2.6rem,9dvh,4rem)]",
        cur.flip ? "border-rose-300 bg-rose-500/30" : "border-white bg-indigo-950/80",
      )} dir="ltr" aria-hidden="true">
        {shown.arrow}
      </div>
      <div className="mx-auto grid w-fit grid-cols-3 grid-rows-3 gap-2" dir="ltr">
        {DIRS.map((d) => (
          <button key={d.id} data-kbd onClick={() => tap(d.id)} aria-label={d.id}
            className={cn(
              "h-[clamp(3.6rem,10dvh,4.8rem)] w-[clamp(3.6rem,10dvh,4.8rem)] rounded-2xl border-4 border-white bg-indigo-600 text-[clamp(1.6rem,5dvh,2.2rem)] shadow-[0_6px_0_rgba(30,27,75,.55)] transition-transform active:scale-95",
              d.cls,
            )}>
            {d.arrow}
          </button>
        ))}
      </div>
    </LevelFrame>
  );
}
