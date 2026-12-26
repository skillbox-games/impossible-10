import { useEffect, useMemo, useRef, useState } from "react";
import { LevelFrame, inMountGrace, usePausableTimers, useShiftOnResume } from "./shared";
import { shuffle } from "@/lib/gameLogic";
import { cn } from "@/lib/utils";
import { useLang } from "@/lib/i18n";
import { t3 } from "@/lib/i18n3";

// v22.5 FINAL BOSS — deliberately NOT another Stroop round (that is Level 2).
// No colour words anywhere: five different skills, escalating speed, and
// one mistake (wrong tap, early tap or timeout) ends the level.
//   1 Timing tap ×3 · 2 memory sequence in reverse · 3 green/red reflex ×5
//   4 reverse word/number ×4 · 5 Overdrive mixed sprint ×8
const TIMING_HITS = 3;
const REACTION_GREENS = 5;
const REVERSE_ROUNDS = 4;
const OVERDRIVE_ROUNDS = 8;
const PADS = [
  { id: "tri", glyph: "▲", cls: "border-sky-300 bg-sky-500/25 text-sky-100" },
  { id: "dot", glyph: "●", cls: "border-amber-300 bg-amber-500/25 text-amber-100" },
  { id: "box", glyph: "■", cls: "border-fuchsia-300 bg-fuchsia-500/25 text-fuchsia-100" },
  { id: "star", glyph: "★", cls: "border-emerald-300 bg-emerald-500/25 text-emerald-100" },
];
const WORDS_5 = ["LASER", "ROBOT", "TIGER", "STORM", "MAGIC", "PIZZA", "DANCE", "POWER", "BRAVE", "ZEBRA"];
const WORDS_6 = ["ROCKET", "PLANET", "DANGER", "REFLEX", "PUZZLE", "GALAXY", "WIZARD", "DRAGON"];
const WORDS_7 = ["THUNDER", "VICTORY", "MYSTERY", "JOURNEY", "CAPITAL", "DIAMOND", "VOLCANO", "PYRAMID", "OCTOPUS"];
const WORDS_4 = ["TRAP", "BOSS", "NEON", "STAR", "MOON", "HERO", "KING", "FIRE"];

const reverse = (s) => [...s].reverse().join("");
const clampMin = (v, min) => Math.max(min, v);

function makeReverseRound(rng, kind, wordPool, digits) {
  let prompt;
  if (kind === "word") {
    prompt = wordPool[Math.floor(rng() * wordPool.length)];
  } else {
    prompt = String(1 + Math.floor(rng() * 9));
    for (let i = 1; i < digits; i++) prompt += String(Math.floor(rng() * 10));
    if (prompt.endsWith("0")) prompt = `${prompt.slice(0, -1)}${1 + Math.floor(rng() * 9)}`;
    if (reverse(prompt) === prompt) prompt = `${(Number(prompt[0]) % 9) + 1}${prompt.slice(1)}`;
  }
  const answer = reverse(prompt);
  const options = new Set([answer, prompt]);
  // Near-miss distractors: one adjacent swap, then one changed character.
  let guard = 0;
  while (options.size < 4 && guard < 60) {
    guard++;
    const chars = [...answer];
    if (guard % 2 === 1) {
      const i = Math.floor(rng() * (chars.length - 1));
      [chars[i], chars[i + 1]] = [chars[i + 1], chars[i]];
    } else {
      const i = Math.floor(rng() * chars.length);
      chars[i] = kind === "word"
        ? "ABCDEFGHJKLMNPRSTUVXYZ"[Math.floor(rng() * 23)]
        : String((Number(chars[i]) + 1 + Math.floor(rng() * 8)) % 10);
    }
    options.add(chars.join(""));
  }
  return { kind: "reverse", prompt, answer, options: shuffle(rng, [...options]) };
}

function makePlan(rng, map) {
  const m = Math.max(0, map - 1);
  const timing = Array.from({ length: TIMING_HITS }, (_, i) => ({
    center: 20 + rng() * 60,
    width: clampMin([15, 12, 9.5][i] - m * 0.35, 6.5),
    sweepMs: clampMin([1500, 1220, 980][i] - m * 35, 720),
    offset: rng(),
  }));
  const memLen = map >= 7 ? 7 : 6;
  const memory = [];
  while (memory.length < memLen) {
    const pad = Math.floor(rng() * PADS.length);
    if (memory[memory.length - 1] !== pad) memory.push(pad);
  }
  const reaction = [{ type: "wait", ms: 700 + rng() * 450 }];
  for (let g = 0; g < REACTION_GREENS; g++) {
    const reds = g === 0 ? 1 + Math.floor(rng() * 2) : Math.floor(rng() * 3);
    for (let r = 0; r < reds; r++) {
      reaction.push({ type: "red", ms: 430 + rng() * 340 });
      reaction.push({ type: "wait", ms: 320 + rng() * 480 });
    }
    reaction.push({
      type: "green",
      ms: clampMin([680, 620, 560, 500, 450][g] - m * 18, 360),
    });
    if (g < REACTION_GREENS - 1) reaction.push({ type: "wait", ms: 380 + rng() * 420 });
  }
  const wordPool = map <= 3 ? WORDS_5 : map <= 6 ? WORDS_6 : WORDS_7;
  const reverseRounds = Array.from({ length: REVERSE_ROUNDS }, (_, i) =>
    makeReverseRound(rng, i % 2 ? "number" : "word", wordPool, map >= 7 ? 5 : 4));
  const overdrive = Array.from({ length: OVERDRIVE_ROUNDS }, (_, i) => {
    if (i % 2 === 0) return makeReverseRound(rng, i % 4 === 0 ? "word" : "number", WORDS_4, 3);
    const target = Math.floor(rng() * PADS.length);
    return {
      kind: "symbol",
      prompt: PADS[target].glyph,
      answer: PADS[target].glyph,
      options: shuffle(rng, PADS.map((p) => p.glyph)),
    };
  });
  return { timing, memory, reaction, reverseRounds, overdrive };
}

function DeadlineBar({ deadline }) {
  const fillRef = useRef(null);
  const textRef = useRef(null);
  useEffect(() => {
    if (!deadline) return undefined;
    let raf = 0;
    const paint = () => {
      const left = Math.max(0, deadline.at - performance.now());
      const pct = Math.max(0, Math.min(1, left / Math.max(1, deadline.total)));
      if (fillRef.current) {
        fillRef.current.style.transform = `scaleX(${pct})`;
        fillRef.current.style.background = left <= 900 ? "#f43f5e" : pct < 0.45 ? "#fbbf24" : "#34d399";
      }
      if (textRef.current) textRef.current.textContent = `⏱️ ${(left / 1000).toFixed(1)}s`;
      if (left > 0) raf = requestAnimationFrame(paint);
    };
    raf = requestAnimationFrame(paint);
    return () => cancelAnimationFrame(raf);
  }, [deadline]);
  return (
    <div className="flex h-9 shrink-0 items-center gap-2" dir="ltr" aria-hidden="true">
      <span ref={textRef} className="font-heading w-16 shrink-0 text-base font-extrabold tabular-nums text-white">
        {deadline ? `⏱️ ${(deadline.total / 1000).toFixed(1)}s` : ""}
      </span>
      <div className="relative h-3 flex-1 overflow-hidden rounded-full border-2 border-white/40 bg-black/40">
        {deadline && (
          <div ref={fillRef} className="absolute inset-0 origin-left rounded-full will-change-transform"
            style={{ transform: "scaleX(1)", background: "#34d399" }} />
        )}
      </div>
    </div>
  );
}

function TimingStage({ target, tapLabel, onTap, paused = false }) {
  const markerRef = useRef(null);
  const startRef = useRef(performance.now());
  // Marker sweep freezes across a pause (start shifts on resume).
  useShiftOnResume(paused, startRef);
  const position = () => {
    const cycle = ((performance.now() - startRef.current) / target.sweepMs + target.offset) % 2;
    return (cycle <= 1 ? cycle : 2 - cycle) * 100;
  };
  useEffect(() => {
    let raf = 0;
    const paint = () => {
      if (markerRef.current) markerRef.current.style.left = `${position()}%`;
      raf = requestAnimationFrame(paint);
    };
    raf = requestAnimationFrame(paint);
    return () => cancelAnimationFrame(raf);
    // position reads only refs + the fixed target for this hit.
  }, [target]);
  return (
    <div className="flex min-h-0 flex-1 flex-col justify-center gap-[clamp(0.6rem,2.5dvh,1.25rem)]">
      <div className="relative h-[clamp(3.2rem,17dvh,7rem)] shrink-0 overflow-hidden rounded-3xl border-4 border-white/70 bg-indigo-950/80" dir="ltr" aria-hidden="true">
        <div className="absolute inset-y-0 rounded-lg border-x-4 border-emerald-200 bg-emerald-400/70 shadow-[0_0_28px_rgba(52,211,153,.8)]"
          style={{ left: `${target.center - target.width / 2}%`, width: `${target.width}%` }} />
        <span className="absolute top-1/2 -translate-x-1/2 -translate-y-1/2 text-3xl"
          style={{ left: `${target.center}%` }}>🎯</span>
        <div ref={markerRef} className="absolute inset-y-0 w-1.5 -translate-x-1/2 bg-white shadow-[0_0_16px_#fff]" style={{ left: "0%" }} />
      </div>
      <button type="button" data-kbd-primary aria-keyshortcuts="Space"
        onClick={() => onTap(position())}
        className="font-heading h-[clamp(3.2rem,16dvh,7rem)] shrink-0 rounded-3xl border-4 border-white bg-rose-600 text-[clamp(1.6rem,6dvh,2.4rem)] font-black uppercase text-white shadow-[0_8px_0_rgba(30,27,75,.55)] transition-transform active:translate-y-1 active:scale-[0.98]">
        {tapLabel}
      </button>
    </div>
  );
}

export default function Level10Boss({ rng, onDone, boost = 0, map = 1, paused = false }) {
  const lang = useLang();
  const plan = useMemo(() => makePlan(rng, map), []);
  const startRef = useRef(performance.now());
  const doneRef = useRef(false);
  const deadlineRef = useRef(null);
  const boostBankRef = useRef(0);
  const lastBoostRef = useRef(0);
  const [deadline, setDeadlineState] = useState(null);
  const [s, setS] = useState({ phase: 1, step: 0, mode: "timing", event: 0, flash: -1, entry: 0 });
  // Pause: phase-driver timers freeze (memory playback, reaction waits,
  // intermissions), the active deadline banks its remaining time, and
  // elapsed scoring shifts — timing/memory/reaction windows cannot be
  // stretched, and the opaque overlay hides the stage meanwhile.
  const timers = usePausableTimers(paused);
  useShiftOnResume(paused, startRef);
  const pausedRef = useRef(paused); pausedRef.current = paused;
  const frozenDeadlineRef = useRef(null);
  const m = Math.max(0, map - 1);

  const setDeadline = (next) => {
    deadlineRef.current = next;
    setDeadlineState(next);
  };
  const armDeadline = (baseMs, eligible, phase) => {
    const banked = eligible ? boostBankRef.current : 0;
    if (eligible) boostBankRef.current = 0;
    const total = baseMs + banked;
    const next = { at: performance.now() + total, total, eligible, phase, id: `${phase}-${performance.now()}` };
    if (pausedRef.current) { frozenDeadlineRef.current = { ...next, remaining: total }; setDeadline(null); }
    else setDeadline(next);
  };
  // Bank / restore the active deadline across a pause.
  useEffect(() => {
    if (paused) {
      const cur = deadlineRef.current;
      if (cur) {
        frozenDeadlineRef.current = { ...cur, remaining: Math.max(0, cur.at - performance.now()) };
        setDeadline(null);
      }
    } else if (frozenDeadlineRef.current) {
      const f = frozenDeadlineRef.current;
      frozenDeadlineRef.current = null;
      setDeadline({ at: performance.now() + f.remaining, total: f.total, eligible: f.eligible, phase: f.phase, id: f.id });
    }
  }, [paused]);
  const finish = (pass, why = "") => {
    if (doneRef.current) return;
    doneRef.current = true;
    setDeadline(null);
    onDone(pass, performance.now() - startRef.current, why);
  };
  const fail = (key, phase = s.phase) => finish(false,
    t3(lang, key).replace("{p}", phase));
  const failTime = (phase) => fail("l10FailTime", phase);
  const expired = () => deadlineRef.current && performance.now() > deadlineRef.current.at;

  // +5s power-up / card freeze: extends a thinking deadline (memory input,
  // reverse, Overdrive) or banks for the next one. Reflex/timing stay pure.
  useEffect(() => {
    const delta = boost - lastBoostRef.current;
    if (delta <= 0) return;
    lastBoostRef.current = boost;
    const add = delta * 5000;
    const cur = deadlineRef.current;
    const frozen = frozenDeadlineRef.current;
    if (cur?.eligible && cur.at > performance.now()) {
      setDeadline({ ...cur, at: cur.at + add, total: cur.total + add });
    } else if (frozen?.eligible) {
      frozenDeadlineRef.current = { ...frozen, remaining: frozen.remaining + add, total: frozen.total + add };
    } else {
      boostBankRef.current += add;
    }
  }, [boost]);

  // Deadline expiry (backup to the per-phase timers below). While
  // paused the deadline is banked (null), so this cannot fire.
  useEffect(() => {
    if (!deadline || paused) return undefined;
    const id = window.setTimeout(() => {
      if (!doneRef.current && deadlineRef.current?.id === deadline.id) failTime(deadline.phase);
    }, Math.max(0, deadline.at - performance.now()) + 20);
    return () => window.clearTimeout(id);
  }, [deadline, paused]);

  const startPhase = (phase) => {
    setDeadline(null);
    if (phase === 2) setS({ phase, step: 0, mode: "memory-watch", event: 0, flash: -1, entry: 0 });
    else if (phase === 3) setS({ phase, step: 0, mode: "reaction", event: 0, flash: -1, entry: 0 });
    else setS({ phase, step: 0, mode: "choice", event: 0, flash: -1, entry: 0 });
  };
  const clearPhase = (next) => {
    setDeadline(null);
    setS({ phase: next, step: 0, mode: "clear", event: 0, flash: -1, entry: 0 });
  };

  // Phase drivers: intermission, timing budget, memory playback, reaction
  // signal schedule and per-round choice deadlines.
  useEffect(() => {
    if (doneRef.current) return undefined;
    const ids = [];
    const later = (ms, fn) => ids.push(timers.later(ms, fn));
    if (s.mode === "clear") {
      later(800, () => startPhase(s.phase));
    } else if (s.mode === "timing") {
      armDeadline(plan.timing[s.step].sweepMs * 2.4, false, 1);
    } else if (s.mode === "memory-watch") {
      const stepMs = clampMin(520 - m * 20, 340);
      plan.memory.forEach((_, i) => {
        later(450 + i * stepMs, () => setS((v) => ({ ...v, flash: i })));
        later(450 + i * stepMs + stepMs * 0.68, () => setS((v) => ({ ...v, flash: -1 })));
      });
      later(520 + plan.memory.length * stepMs, () => {
        setS((v) => ({ ...v, mode: "memory-input", flash: -1, entry: 0 }));
        armDeadline(clampMin(8000 - m * 260, 5200), true, 2);
      });
    } else if (s.mode === "reaction") {
      const ev = plan.reaction[s.event];
      if (!ev) return undefined;
      if (ev.type === "green") {
        armDeadline(ev.ms, false, 3);
      } else {
        setDeadline(null);
        later(ev.ms, () => setS((v) => ({ ...v, event: v.event + 1 })));
      }
    } else if (s.mode === "choice" && s.phase === 4) {
      armDeadline(clampMin([3400, 3000, 2600, 2200][s.step] - m * 90, 1500), true, 4);
    } else if (s.mode === "choice" && s.phase === 5) {
      armDeadline(clampMin(1900 - s.step * 135 - m * 35, 800), true, 5);
    }
    return () => ids.forEach((id) => timers.clear(id));
    // Drivers key off the discrete stage only; helpers read fresh refs.
  }, [s.phase, s.step, s.mode, s.event]);

  const tapTiming = (pos) => {
    if (paused || doneRef.current || s.mode !== "timing" || inMountGrace(startRef)) return;
    if (expired()) return failTime(1);
    const target = plan.timing[s.step];
    if (Math.abs(pos - target.center) > target.width / 2) return fail("bossFailTiming", 1);
    setDeadline(null);
    if (s.step + 1 >= TIMING_HITS) clearPhase(2);
    else setS((v) => ({ ...v, step: v.step + 1 }));
  };

  const tapPad = (pad) => {
    if (paused || doneRef.current) return;
    if (s.mode === "memory-watch") return fail("bossFailMemory", 2);
    if (s.mode !== "memory-input") return;
    if (expired()) return failTime(2);
    const expected = [...plan.memory].reverse()[s.entry];
    if (pad !== expected) return fail("bossFailMemory", 2);
    if (s.entry + 1 >= plan.memory.length) clearPhase(3);
    else setS((v) => ({ ...v, entry: v.entry + 1 }));
  };

  const reactionEvent = plan.reaction[s.event];
  const greensDone = plan.reaction.slice(0, s.event).filter((e) => e.type === "green").length;
  const tapReaction = () => {
    if (paused || doneRef.current || s.mode !== "reaction") return;
    if (reactionEvent?.type !== "green") return fail("bossFailReaction", 3);
    if (expired()) return failTime(3);
    setDeadline(null);
    if (greensDone + 1 >= REACTION_GREENS) clearPhase(4);
    else setS((v) => ({ ...v, event: v.event + 1 }));
  };

  const round = s.phase === 4 ? plan.reverseRounds[s.step]
    : s.phase === 5 ? plan.overdrive[s.step] : null;
  const pickChoice = (option) => {
    if (paused || doneRef.current || s.mode !== "choice" || !round) return;
    if (expired()) return failTime(s.phase);
    if (option !== round.answer) {
      return fail(s.phase === 5 ? "bossFailOverdrive" : "bossFailReverse", s.phase);
    }
    setDeadline(null);
    const total = s.phase === 4 ? REVERSE_ROUNDS : OVERDRIVE_ROUNDS;
    if (s.step + 1 < total) setS((v) => ({ ...v, step: v.step + 1 }));
    else if (s.phase === 4) clearPhase(5);
    else finish(true);
  };

  const prompt = s.mode === "clear" ? t3(lang, `bossStep${s.phase}`)
    : s.phase === 1 ? t3(lang, "bossTimingPrompt")
    : s.phase === 2 ? t3(lang, s.mode === "memory-watch" ? "bossMemoryWatch" : "bossMemoryReverse")
    : s.phase === 3 ? t3(lang, "bossReactionPrompt")
    : s.phase === 4 ? t3(lang, "bossReversePrompt")
    : t3(lang, round?.kind === "symbol" ? "bossOverdriveSymbol" : "bossOverdriveReverse");
  const sub = s.mode === "clear" ? t3(lang, "bossOneMistake")
    : s.phase === 1 ? t3(lang, "bossTimingSub").replace("{x}", s.step + 1).replace("{y}", TIMING_HITS)
    : s.phase === 2 ? t3(lang, "bossMemorySub").replace("{n}", plan.memory.length)
    : s.phase === 3 ? t3(lang, "bossReactionSub").replace("{x}", greensDone).replace("{y}", REACTION_GREENS)
    : s.phase === 4 ? t3(lang, "bossReverseSub").replace("{x}", s.step + 1).replace("{y}", REVERSE_ROUNDS)
    : t3(lang, "bossOverdriveSub").replace("{x}", s.step + 1).replace("{y}", OVERDRIVE_ROUNDS)
      .replace("{s}", deadline ? (deadline.total / 1000).toFixed(1) : "—");
  const stepTotal = [TIMING_HITS, plan.memory.length, REACTION_GREENS, REVERSE_ROUNDS, OVERDRIVE_ROUNDS][s.phase - 1];
  const stepDone = s.mode === "clear" ? 0
    : s.phase === 2 ? s.entry
    : s.phase === 3 ? greensDone
    : s.step;

  return (
    <LevelFrame prompt={prompt} sub={sub}>
      <div className="mx-auto flex min-h-0 w-full max-w-xl flex-1 flex-col">
        <div className="flex shrink-0 items-center justify-between gap-2 text-[clamp(0.72rem,2.2dvh,0.9rem)] font-bold uppercase tracking-[0.16em] text-rose-200">
          <span className="truncate">{t3(lang, "bossIntegrity")}</span>
          <span className={cn("shrink-0 rounded-full px-2.5 py-0.5 text-white",
            s.phase === 5 ? "animate-pulse bg-rose-600" : "bg-white/15")}>
            {t3(lang, "bossPhase").replace("{p}", s.phase)}
          </span>
        </div>
        <div className="mt-1.5 flex shrink-0 gap-1" aria-hidden="true">
          {[1, 2, 3, 4, 5].map((p) => (
            <span key={p} className={cn("h-2 flex-1 rounded-full",
              p < s.phase || s.mode === "clear" && p < s.phase ? "bg-emerald-400"
                : p === s.phase ? "bg-rose-400" : "bg-white/15")} />
          ))}
        </div>
        <DeadlineBar deadline={deadline} />
        <div className="mb-1 flex shrink-0 justify-center gap-1" aria-hidden="true">
          {Array.from({ length: stepTotal }).map((_, i) => (
            <span key={i} className={cn("h-2 min-w-0 max-w-8 flex-1 rounded-full",
              i < stepDone ? "bg-emerald-400" : "bg-white/15")} />
          ))}
        </div>

        {s.mode === "clear" && (
          <div className="grid min-h-0 flex-1 place-items-center" role="status">
            <span className="animate-pop-in grid h-[clamp(5rem,20dvh,8rem)] w-[clamp(5rem,20dvh,8rem)] place-items-center rounded-full border-4 border-emerald-200 bg-emerald-500 text-[clamp(2.6rem,10dvh,4rem)] font-black text-white shadow-[0_0_36px_rgba(52,211,153,.75)]">✓</span>
          </div>
        )}

        {s.mode === "timing" && (
          <TimingStage key={s.step} target={plan.timing[s.step]} paused={paused}
            tapLabel={t3(lang, "bossTap")} onTap={tapTiming} />
        )}

        {(s.mode === "memory-watch" || s.mode === "memory-input") && (
          <div className="flex min-h-0 flex-1 flex-col justify-center gap-[clamp(0.6rem,2.5dvh,1.1rem)]">
            <div className="flex h-[clamp(2rem,9dvh,4rem)] shrink-0 items-center justify-center gap-1.5" dir="ltr" aria-hidden="true">
              {plan.memory.map((pad, i) => (
                <span key={i} className={cn("grid h-[clamp(2.2rem,8dvh,3.2rem)] w-[clamp(2.2rem,8dvh,3.2rem)] place-items-center rounded-xl border-2 text-[clamp(1.1rem,4.5dvh,1.6rem)] font-black transition-all",
                  s.mode === "memory-watch" && s.flash === i
                    ? "scale-110 border-white bg-white text-indigo-950 shadow-[0_0_24px_#fff]"
                    : "border-white/20 bg-white/[0.05] text-white/25")}>
                  {s.mode === "memory-watch" && s.flash === i ? PADS[pad].glyph : "?"}
                </span>
              ))}
            </div>
            <div className="grid grid-cols-2 gap-2.5" dir="ltr">
              {PADS.map((pad, i) => {
                const lit = s.mode === "memory-watch" && s.flash >= 0
                  && plan.memory[s.flash] === i;
                return (
                  <button key={pad.id} type="button" data-kbd aria-keyshortcuts={String(i + 1)}
                    aria-label={pad.glyph} onClick={() => tapPad(i)}
                    className={cn("h-[clamp(3rem,15dvh,6.5rem)] rounded-3xl border-4 text-[clamp(2rem,8dvh,3.2rem)] font-black shadow-[0_7px_0_rgba(30,27,75,.55)] transition-all active:translate-y-1 active:scale-[0.97]",
                      pad.cls, lit && "scale-[1.04] border-white bg-white text-indigo-950 shadow-[0_0_32px_#fff]")}>
                    {pad.glyph}
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {s.mode === "reaction" && (
          <button type="button" data-kbd-primary aria-keyshortcuts="Space" onClick={tapReaction}
            className={cn("font-heading flex min-h-0 flex-1 flex-col items-center justify-center rounded-3xl border-4 transition-colors duration-75 active:scale-[0.99]",
              reactionEvent?.type === "green"
                ? "border-emerald-200 bg-emerald-500 text-[#04140e] shadow-[0_0_40px_rgba(52,211,153,.8)]"
                : reactionEvent?.type === "red"
                  ? "border-rose-200 bg-rose-600 text-white shadow-[0_0_40px_rgba(244,63,94,.8)]"
                  : "border-white/30 bg-indigo-950/80 text-white")}>
            <span className="text-[clamp(4rem,18dvh,7rem)] font-black leading-none" aria-hidden="true">
              {reactionEvent?.type === "green" ? "✓" : reactionEvent?.type === "red" ? "✕" : "…"}
            </span>
            <span className="mt-2 text-[clamp(1.4rem,5.5dvh,2.2rem)] font-black uppercase tracking-wide">
              {reactionEvent?.type === "green" ? t3(lang, "bossTap") : t3(lang, "bossWait")}
            </span>
          </button>
        )}

        {s.mode === "choice" && round && (
          <div className="flex min-h-0 flex-1 flex-col justify-center gap-[clamp(0.6rem,2.5dvh,1.1rem)]">
            <div className="flex h-[clamp(3.2rem,16dvh,7rem)] shrink-0 items-center justify-center rounded-3xl border-4 border-white/70 bg-indigo-950/80 px-3" dir="ltr">
              <span className="font-heading truncate text-[clamp(2rem,9dvh,3.6rem)] font-black uppercase leading-none tracking-[0.12em] text-white">
                {round.prompt}
              </span>
            </div>
            <div className="grid grid-cols-2 gap-2.5" dir="ltr">
              {round.options.map((option, i) => (
                <button key={`${option}-${i}`} type="button" data-kbd aria-keyshortcuts={String(i + 1)}
                  onClick={() => pickChoice(option)}
                  className="font-heading h-[clamp(2.8rem,12dvh,5.5rem)] truncate rounded-2xl border-4 border-white/70 bg-white/[0.07] px-2 text-[clamp(1.25rem,5dvh,2rem)] font-black uppercase tracking-wide text-white shadow-[0_6px_0_rgba(30,27,75,.55)] transition-transform active:translate-y-1 active:scale-[0.97]">
                  {option}
                </button>
              ))}
            </div>
          </div>
        )}
      </div>
    </LevelFrame>
  );
}
