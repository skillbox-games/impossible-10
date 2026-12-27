import { useEffect, useMemo, useRef, useState } from "react";
import { LevelFrame, TimerBar, inMountGrace, useCountdown, useTimers } from "./shared";
import { shuffle } from "@/lib/gameLogic";
import { cn } from "@/lib/utils";
import { useLang } from "@/lib/i18n";
import { t6 } from "@/lib/i18n6";
import { playTone } from "@/lib/sound";

// v46: six MORE mini-games (owner 27.12: v45 felt like "only design
// changed"). Together with tapOrder/patternEcho/arrowRush every map
// 2-10 now has at least three slots whose TASK is different from the
// classic baseline — not just a visual effect or a clock.
//   pairs    flip cards, find matching pairs (memory match)
//   count    dots flash briefly, tap how many there were
//   sort     tap shapes smallest -> biggest
//   next     pattern sequence, tap what comes next
//   balance  keep a drifting needle inside the green zone
//   whack    whack-a-mole: tap only the target, never the bomb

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

const PAIR_GLYPHS = ["🍄", "🦊", "🌙", "⚡", "🍓", "🎈"];
export function LevelPairs({ rng, onDone, boost = 0, map = 2, soundOn = true }) {
  const lang = useLang();
  const PAIRS = map >= 8 ? 6 : 5;
  const TOTAL = map >= 8 ? 26000 : 30000;
  const { startRef, finish } = useFinish(onDone);
  const timers = useTimers();
  const deck = useMemo(
    () => shuffle(rng, PAIR_GLYPHS.slice(0, PAIRS).flatMap((g, i) => [{ id: i, g }, { id: i, g }])),
    [],
  );
  const [open, setOpen] = useState([]);
  const [matched, setMatched] = useState([]);
  const lockRef = useRef(false);
  const timer = useCountdown(TOTAL, () => finish(false, t6(lang, "pairsFail")), true, 0, boost);
  const tap = (idx) => {
    if (inMountGrace(startRef) || lockRef.current || open.includes(idx) || matched.includes(deck[idx].id)) return;
    playTone("pop", soundOn, idx % 5);
    const nextOpen = [...open, idx];
    setOpen(nextOpen);
    if (nextOpen.length < 2) return;
    const [a, b] = nextOpen;
    if (deck[a].id === deck[b].id) {
      const nextMatched = [...matched, deck[a].id];
      setMatched(nextMatched);
      setOpen([]);
      playTone("win", soundOn);
      if (nextMatched.length >= PAIRS) finish(true);
    } else {
      lockRef.current = true;
      timers.later(map >= 8 ? 650 : 850, () => { setOpen([]); lockRef.current = false; });
    }
  };
  return (
    <LevelFrame prompt={`🃏 ${t6(lang, "pairsPrompt")}`} sub={`${matched.length} / ${PAIRS}`}>
      <TimerBar timer={timer} className="mb-3" />
      <div className="grid grid-cols-4 gap-2.5" dir="ltr">
        {deck.map((card, idx) => {
          const shown = open.includes(idx) || matched.includes(card.id);
          return (
            <button key={idx} data-kbd onClick={() => tap(idx)} aria-label={shown ? card.g : "?"}
              className={cn(
                "h-[clamp(3.6rem,10.5dvh,5rem)] rounded-2xl border-4 text-[clamp(1.6rem,5dvh,2.3rem)] font-black shadow-[0_6px_0_rgba(30,27,75,.55)] transition-all active:scale-95",
                matched.includes(card.id)
                  ? "border-emerald-200 bg-emerald-500"
                  : shown
                    ? "border-white bg-amber-300"
                    : "border-white/70 bg-indigo-700 text-white",
              )}>
              {shown ? card.g : "?"}
            </button>
          );
        })}
      </div>
    </LevelFrame>
  );
}

export function LevelCountFlash({ rng, onDone, boost = 0, map = 2, soundOn = true }) {
  const lang = useLang();
  const ROUNDS = map >= 8 ? 4 : 3;
  const { startRef, finish } = useFinish(onDone);
  const timers = useTimers();
  const rounds = useMemo(() => Array.from({ length: ROUNDS }, () => {
    const count = 5 + Math.floor(rng() * (map >= 8 ? 9 : 7)); // 5..13 / 5..11
    const dots = Array.from({ length: count }, () => ({
      x: 6 + rng() * 86, y: 8 + rng() * 80,
    }));
    const opts = new Set([count]);
    while (opts.size < 4) {
      const d = count + (Math.floor(rng() * 7) - 3);
      if (d >= 2 && d !== count) opts.add(d);
    }
    return { count, dots, options: shuffle(rng, [...opts]) };
  }), []);
  const [round, setRound] = useState(0);
  const [phase, setPhase] = useState("flash"); // flash -> answer
  const cur = rounds[Math.min(round, ROUNDS - 1)];
  useEffect(() => {
    setPhase("flash");
    const id = timers.later(map >= 8 ? 950 : 1250, () => setPhase("answer"));
    return () => timers.clear(id);
  }, [round]);
  const timer = useCountdown(ROUNDS * 7000, () => finish(false, t6(lang, "countFail")), true, 0, boost);
  const tap = (n) => {
    if (phase !== "answer" || inMountGrace(startRef)) return;
    if (n !== cur.count) { playTone("fail", soundOn); finish(false, t6(lang, "countFail")); return; }
    playTone("pop", soundOn, round + 2);
    if (round + 1 >= ROUNDS) finish(true);
    else setRound(round + 1);
  };
  return (
    <LevelFrame prompt={`✨ ${t6(lang, "countPrompt")}`} sub={`${round} / ${ROUNDS}`}>
      <TimerBar timer={timer} className="mb-3" />
      <div className="relative mx-auto h-[clamp(11rem,34dvh,16rem)] w-full max-w-sm shrink-0 rounded-3xl border-4 border-white bg-indigo-950/85" dir="ltr" aria-hidden="true">
        {phase === "flash" && cur.dots.map((d, i) => (
          <span key={i} className="absolute h-6 w-6 -translate-x-1/2 -translate-y-1/2 rounded-full bg-amber-300 shadow-[0_0_14px_rgba(252,211,77,.9)]"
            style={{ left: `${d.x}%`, top: `${d.y}%` }} />
        ))}
        {phase === "answer" && (
          <span className="absolute inset-0 grid place-items-center text-6xl">🤔</span>
        )}
      </div>
      <div className="mt-3 grid grid-cols-4 gap-2.5" dir="ltr">
        {cur.options.map((n) => (
          <button key={n} data-kbd disabled={phase !== "answer"} onClick={() => tap(n)}
            className="font-heading h-[clamp(3.4rem,10dvh,4.6rem)] rounded-2xl border-4 border-white bg-sky-500 text-[clamp(1.4rem,4.5dvh,2rem)] font-black text-white shadow-[0_6px_0_rgba(30,27,75,.55)] transition-transform active:scale-95 disabled:opacity-40">
            {n}
          </button>
        ))}
      </div>
    </LevelFrame>
  );
}

const SORT_GLYPHS = ["⭐", "🍎", "🦋", "🎈", "🐢", "🌸", "🍩", "🚀"];
export function LevelSortSize({ rng, onDone, boost = 0, map = 3, soundOn = true }) {
  const lang = useLang();
  const COUNT = map >= 8 ? 8 : 7;
  const { startRef, finish } = useFinish(onDone);
  const items = useMemo(() => {
    const sizes = Array.from({ length: COUNT }, (_, i) => i); // 0 smallest
    return shuffle(rng, sizes.map((s, i) => ({ size: s, glyph: SORT_GLYPHS[i % SORT_GLYPHS.length] })));
  }, []);
  const [next, setNext] = useState(0);
  const timer = useCountdown(map >= 8 ? 13000 : 16000, () => finish(false, t6(lang, "sortFail")), true, 0, boost);
  const tap = (size) => {
    if (inMountGrace(startRef) || size < next) return;
    if (size !== next) { playTone("fail", soundOn); finish(false, t6(lang, "sortFail")); return; }
    playTone("pop", soundOn, size);
    if (size + 1 >= COUNT) finish(true);
    else setNext(size + 1);
  };
  return (
    <LevelFrame prompt={`📏 ${t6(lang, "sortPrompt")}`} sub={`${next} / ${COUNT}`}>
      <TimerBar timer={timer} className="mb-3" />
      <div className="grid grid-cols-4 gap-2.5" dir="ltr">
        {items.map((item) => (
          <button key={item.size} data-kbd onClick={() => tap(item.size)} disabled={item.size < next}
            aria-label={`size ${item.size + 1}`}
            className={cn(
              "grid h-[clamp(4.2rem,13dvh,6rem)] place-items-center rounded-2xl border-4 shadow-[0_6px_0_rgba(30,27,75,.55)] transition-transform active:scale-95",
              item.size < next ? "border-emerald-200 bg-emerald-500 opacity-70" : "border-white bg-indigo-600",
            )}>
            <span style={{ fontSize: `${1.05 + item.size * 0.34}rem`, lineHeight: 1 }}>
              {item.size < next ? "✓" : item.glyph}
            </span>
          </button>
        ))}
      </div>
    </LevelFrame>
  );
}

const SEQ_SETS = [
  ["🔴", "🔵", "🟡", "🟢"],
  ["⭐", "🌙", "☀️", "🪐"],
  ["🍎", "🍐", "🍇", "🍓"],
  ["🐶", "🐱", "🐸", "🦊"],
];
export function LevelNextSeq({ rng, onDone, boost = 0, map = 4, soundOn = true }) {
  const lang = useLang();
  const ROUNDS = map >= 8 ? 6 : 5;
  const { startRef, finish } = useFinish(onDone);
  const rounds = useMemo(() => Array.from({ length: ROUNDS }, () => {
    const set = SEQ_SETS[Math.floor(rng() * SEQ_SETS.length)];
    const kind = Math.floor(rng() * 3); // 0 ABAB, 1 AABB, 2 ABCABC
    const a = Math.floor(rng() * set.length);
    let b = Math.floor(rng() * set.length);
    if (b === a) b = (b + 1) % set.length;
    let c = Math.floor(rng() * set.length);
    if (c === a || c === b) c = (c + 2) % set.length;
    const unit = kind === 0 ? [a, b] : kind === 1 ? [a, a, b, b] : [a, b, c];
    const seq = Array.from({ length: 6 }, (_, i) => unit[i % unit.length]);
    const answer = unit[6 % unit.length];
    return { set, seq, answer, options: shuffle(rng, [0, 1, 2, 3]) };
  }), []);
  const [round, setRound] = useState(0);
  const cur = rounds[Math.min(round, ROUNDS - 1)];
  const timer = useCountdown(ROUNDS * (map >= 8 ? 4500 : 5500), () => finish(false, t6(lang, "nextFail")), true, 0, boost);
  const tap = (idx) => {
    if (inMountGrace(startRef)) return;
    if (idx !== cur.answer) { playTone("fail", soundOn); finish(false, t6(lang, "nextFail")); return; }
    playTone("pop", soundOn, round + 2);
    if (round + 1 >= ROUNDS) finish(true);
    else setRound(round + 1);
  };
  return (
    <LevelFrame prompt={`🧩 ${t6(lang, "nextPrompt")}`} sub={`${round} / ${ROUNDS}`}>
      <TimerBar timer={timer} className="mb-3" />
      <div className="mx-auto flex w-fit items-center gap-1.5 rounded-3xl border-4 border-white bg-indigo-950/85 px-3 py-3" dir="ltr" aria-hidden="true">
        {cur.seq.map((s, i) => (
          <span key={i} className="text-[clamp(1.5rem,5dvh,2.2rem)] leading-none">{cur.set[s]}</span>
        ))}
        <span className="font-heading text-[clamp(1.5rem,5dvh,2.2rem)] font-black leading-none text-amber-300">?</span>
      </div>
      <div className="mt-4 grid grid-cols-4 gap-2.5" dir="ltr">
        {cur.options.map((idx) => (
          <button key={idx} data-kbd onClick={() => tap(idx)} aria-label={cur.set[idx]}
            className="h-[clamp(3.8rem,11dvh,5rem)] rounded-2xl border-4 border-white bg-fuchsia-600 text-[clamp(1.7rem,5.5dvh,2.4rem)] shadow-[0_6px_0_rgba(30,27,75,.55)] transition-transform active:scale-95">
            {cur.set[idx]}
          </button>
        ))}
      </div>
    </LevelFrame>
  );
}

export function LevelBalance({ rng, onDone, boost = 0, map = 5, soundOn = true }) {
  const lang = useLang();
  const NEED_MS = map >= 8 ? 9000 : 7500; // time inside green to win
  const { startRef, doneRef, finish } = useFinish(onDone);
  const needleRef = useRef(null);
  const fillRef = useRef(null);
  const stateRef = useRef(null);
  if (stateRef.current === null) {
    stateRef.current = { pos: 0, vel: 0, inside: 0, drift: 0 };
  }
  const timer = useCountdown(24000, () => finish(false, t6(lang, "balanceFail")), true, 0, boost);
  useEffect(() => {
    let raf = 0;
    let last = performance.now();
    const s = stateRef.current;
    const zone = map >= 8 ? 0.34 : 0.42; // |pos| < zone counts as balanced
    const tick = (now) => {
      const dt = Math.min(50, now - last) / 1000;
      last = now;
      if (!doneRef.current) {
        // Random gusts push the needle; gravity pulls it off-centre.
        if (rng() < dt * 0.55) s.drift = (rng() * 2 - 1) * (0.32 + map * 0.035);
        s.vel += (s.pos * (0.34 + map * 0.03) + s.drift) * dt;
        s.vel *= 0.985;
        s.pos += s.vel * dt * 2.2;
        if (Math.abs(s.pos) >= 1) {
          playTone("fail", soundOn);
          finish(false, t6(lang, "balanceFail"));
          return;
        }
        if (Math.abs(s.pos) < zone) s.inside += dt * 1000;
        if (needleRef.current) {
          needleRef.current.style.left = `${50 + s.pos * 48}%`;
          needleRef.current.style.background = Math.abs(s.pos) < zone ? "#34d399" : "#f43f5e";
        }
        if (fillRef.current) {
          fillRef.current.style.transform = `scaleX(${Math.min(1, s.inside / NEED_MS)})`;
        }
        if (s.inside >= NEED_MS) { playTone("win", soundOn); finish(true); return; }
      }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, []);
  const push = (dir) => {
    if (inMountGrace(startRef)) return;
    stateRef.current.vel += dir * 0.42;
    playTone("pop", soundOn, dir > 0 ? 4 : 2);
  };
  const zonePct = (map >= 8 ? 34 : 42) * 0.96;
  return (
    <LevelFrame prompt={`⚖️ ${t6(lang, "balancePrompt")}`} sub="🟢">
      <TimerBar timer={timer} className="mb-4" />
      <div className="relative mx-auto h-16 w-full max-w-sm shrink-0 rounded-3xl border-4 border-white bg-indigo-950/85" dir="ltr" aria-hidden="true">
        <span className="absolute top-0 h-full rounded bg-emerald-500/45"
          style={{ left: `${50 - zonePct / 2}%`, width: `${zonePct}%` }} />
        <span ref={needleRef}
          className="absolute top-1/2 h-12 w-3 -translate-x-1/2 -translate-y-1/2 rounded-full bg-emerald-400 shadow-[0_0_14px_rgba(52,211,153,.9)]"
          style={{ left: "50%" }} />
        <span className="absolute -top-8 left-1/2 -translate-x-1/2 text-4xl">🎪</span>
      </div>
      <div className="mx-auto mt-4 h-4 w-full max-w-sm shrink-0 overflow-hidden rounded-full border-2 border-white/50 bg-black/40" dir="ltr" aria-hidden="true">
        <div ref={fillRef} className="h-full origin-left rounded-full bg-gradient-to-r from-emerald-400 to-amber-300"
          style={{ transform: "scaleX(0)" }} />
      </div>
      <div className="mt-5 grid grid-cols-2 gap-3" dir="ltr">
        <button data-kbd onClick={() => push(-1)} aria-label="left"
          className="font-heading h-[clamp(4.5rem,14dvh,6rem)] rounded-3xl border-4 border-white bg-sky-600 text-4xl font-black text-white shadow-[0_7px_0_rgba(30,27,75,.55)] transition-transform active:scale-95">
          ⬅️
        </button>
        <button data-kbd onClick={() => push(1)} aria-label="right"
          className="font-heading h-[clamp(4.5rem,14dvh,6rem)] rounded-3xl border-4 border-white bg-sky-600 text-4xl font-black text-white shadow-[0_7px_0_rgba(30,27,75,.55)] transition-transform active:scale-95">
          ➡️
        </button>
      </div>
    </LevelFrame>
  );
}

export function LevelWhack({ rng, onDone, boost = 0, map = 6, soundOn = true }) {
  const lang = useLang();
  const NEED = map >= 8 ? 12 : 10;
  const { startRef, finish } = useFinish(onDone);
  const timers = useTimers();
  const [cell, setCell] = useState(-1);
  const [kind, setKind] = useState("target"); // target | bomb
  const [hits, setHits] = useState(0);
  const hitsRef = useRef(0);
  const cellRef = useRef(-1);
  const kindRef = useRef("target");
  const timer = useCountdown(map >= 8 ? 20000 : 24000, () => finish(false, t6(lang, "whackFail")), true, 0, boost);
  useEffect(() => {
    let alive = true;
    const spawn = () => {
      if (!alive) return;
      const c = Math.floor(rng() * 9);
      const k = rng() < (map >= 8 ? 0.32 : 0.25) ? "bomb" : "target";
      cellRef.current = c; kindRef.current = k;
      setCell(c); setKind(k);
      timers.later(map >= 8 ? 620 : 780, () => {
        if (!alive) return;
        cellRef.current = -1; setCell(-1);
        timers.later(160, spawn);
      });
    };
    const first = timers.later(450, spawn);
    return () => { alive = false; timers.clear(first); };
  }, []);
  const tap = (idx) => {
    if (inMountGrace(startRef) || idx !== cellRef.current) return;
    if (kindRef.current === "bomb") {
      playTone("fail", soundOn);
      finish(false, t6(lang, "whackFail"));
      return;
    }
    playTone("pop", soundOn, hitsRef.current % 6);
    hitsRef.current += 1;
    setHits(hitsRef.current);
    cellRef.current = -1; setCell(-1);
    if (hitsRef.current >= NEED) finish(true);
  };
  return (
    <LevelFrame prompt={`🔨 ${t6(lang, "whackPrompt")}`} sub={`${hits} / ${NEED}`}>
      <TimerBar timer={timer} className="mb-3" />
      <div className="grid grid-cols-3 gap-2.5" dir="ltr">
        {Array.from({ length: 9 }, (_, i) => (
          <button key={i} data-kbd onClick={() => tap(i)}
            aria-label={cell === i ? kind : "hole"}
            className={cn(
              "h-[clamp(4rem,12.5dvh,5.6rem)] rounded-2xl border-4 text-[clamp(1.9rem,6dvh,2.8rem)] shadow-[0_6px_0_rgba(30,27,75,.55)] transition-all active:scale-95",
              cell === i
                ? kind === "bomb"
                  ? "border-rose-200 bg-rose-600"
                  : "border-emerald-200 bg-emerald-500"
                : "border-white/40 bg-indigo-900/80",
            )}>
            {cell === i ? (kind === "bomb" ? "💣" : "🐸") : "🕳️"}
          </button>
        ))}
      </div>
    </LevelFrame>
  );
}
