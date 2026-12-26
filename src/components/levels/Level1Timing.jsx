import { useEffect, useRef, useState } from "react";
import { LevelFrame, usePausableTimers, useShiftOnResume } from "./shared";
import { cn } from "@/lib/utils";
import { useLang } from "@/lib/i18n";
import { t3 } from "@/lib/i18n3";
import { fr } from "@/lib/firstRun";

// v13: elapsed time is painted by direct DOM writes from rAF (no setState per
// frame), so the counter is perfectly smooth and matches real time. Result
// gets a big ✓/✗ badge that stays ~1.9s so success/fail is unmistakable.
export default function Level1Timing({ onDone, map = 1, firstRun = false, paused = false }) {
  const lang = useLang();
  const TARGET = 5000 + (map - 1) * 600;
  const TOLERANCE = Math.max(70, 150 - (map - 1) * 10); // 70ms floor: below that it is luck, not timing
  const [phase, setPhase] = useState("idle");
  const [result, setResult] = useState(null); // {el, diff, pass}
  const [timerVisible, setTimerVisible] = useState(true);
  const startRef = useRef(0);
  const doneRef = useRef(false);
  const timeoutRef = useRef(0);
  const hideTimeoutRef = useRef(0);
  const rafRef = useRef(0);
  const finishRef = useRef(null);
  const finishedRef = useRef(false);
  const resultTimeoutRef = useRef(0);
  const timerRef = useRef(null);
  // Pause freezes the timing window: hide/auto/result timers bank their
  // remaining time and startRef shifts on resume, so pausing mid-count
  // cannot stretch the felt interval (overlay is opaque too).
  const timers = usePausableTimers(paused);
  useShiftOnResume(paused, startRef);
  const pausedRef = useRef(paused); pausedRef.current = paused;
  useEffect(() => () => {
    timers.clear(timeoutRef.current);
    timers.clear(hideTimeoutRef.current);
    timers.clear(resultTimeoutRef.current);
    cancelAnimationFrame(rafRef.current);
  }, []);

  // v14.1: timer is visible for the first 2 seconds (painted via rAF direct
  // DOM writes, no setState per frame), then hides to ? ? ? — the player
  // feels the remaining seconds to the target.
  const begin = () => {
    setPhase("running");
    setTimerVisible(true);
    startRef.current = performance.now();
    const paint = () => {
      if (pausedRef.current) { rafRef.current = requestAnimationFrame(paint); return; }
      const el = performance.now() - startRef.current;
      if (timerRef.current) timerRef.current.textContent = (Math.min(el, 2000) / 1000).toFixed(2);
      if (el < 2000 && !doneRef.current) rafRef.current = requestAnimationFrame(paint);
    };
    rafRef.current = requestAnimationFrame(paint);
    hideTimeoutRef.current = timers.later(2000, () => setTimerVisible(false));
    timeoutRef.current = timers.later(TARGET + 1500, () => { if (!doneRef.current) tapRef.current?.(true); });
  };
  const tapRef = useRef(null);

  const tap = (auto = false) => {
    if (paused && !auto) return;
    if (phase === "idle" && !auto) return begin();
    if (phase !== "running" || doneRef.current) return;
    doneRef.current = true;
    timers.clear(timeoutRef.current);
    timers.clear(hideTimeoutRef.current);
    cancelAnimationFrame(rafRef.current);
    const el = performance.now() - startRef.current;
    const diff = el - TARGET;
    const pass = Math.abs(diff) <= TOLERANCE;
    setResult({ el, diff, pass });
    setPhase("result");
    const off = (Math.abs(diff) / 1000).toFixed(2);
    const why = t3(lang, "l1Fail")
      .replace("{x}", (el / 1000).toFixed(2))
      .replace("{y}", off)
      .replace("{dir}", t3(lang, diff > 0 ? "late" : "early"))
      .replace("{a}", (TARGET / 1000).toFixed(2))
      .replace("{b}", (TOLERANCE / 1000).toFixed(2));
    // Hold the ✓/✗ feedback long enough to read it, no longer: a pass
    // moves on fast, a fail lingers a beat (the why repeats on the fail
    // screen). Tapping the big button skips the wait entirely.
    finishRef.current = () => {
      if (finishedRef.current) return;
      finishedRef.current = true;
      timers.clear(resultTimeoutRef.current);
      onDone(pass, el, pass ? "" : why);
    };
    resultTimeoutRef.current = timers.later(pass ? 1100 : 1500, finishRef.current);
  };
  tapRef.current = tap;

  return (
    <LevelFrame
      prompt={t3(lang, "l1Prompt").replace("{x}", (TARGET / 1000).toFixed(2))}
      sub={
        phase === "idle"
          ? t3(lang, "l1SubIdle")
          : t3(lang, "l1SubRun").replace("{x}", (TOLERANCE / 1000).toFixed(2)).replace("{n}", map)
      }
      coach={firstRun && phase === "idle" ? `${fr(lang, "coach")}: ${fr(lang, "tip1")}` : undefined}
    >
      <div className="flex min-h-0 flex-1 flex-col items-center justify-center">
        {/* fixed-height stage: number / result never shift the button */}
        <div className="flex h-[clamp(5.5rem,24dvh,10rem)] shrink-0 items-center justify-center">
          {phase === "idle" && (
            <p className="font-mono text-[clamp(2.6rem,9dvh,3.6rem)] leading-none text-white/25 tabular-nums">
              {(TARGET / 1000).toFixed(2)}
            </p>
          )}
          {phase === "running" && timerVisible && (
            <p ref={timerRef} className="font-mono text-[clamp(2.6rem,9dvh,3.6rem)] leading-none text-white tabular-nums" aria-hidden="true">0.00</p>
          )}
          {phase === "running" && !timerVisible && (
            <p className="animate-pulse font-mono text-[clamp(2.6rem,9dvh,3.6rem)] leading-none text-white/30" aria-hidden="true">? ? ?</p>
          )}
          {phase === "result" && result && (
            <div className="animate-result-pop flex flex-col items-center text-center" role="status">
              <span
                className={cn(
                  "grid h-[clamp(3rem,13dvh,5.5rem)] w-[clamp(3rem,13dvh,5.5rem)] place-items-center rounded-full border-4 text-[clamp(2.2rem,7dvh,3.2rem)] font-black leading-none text-white",
                  result.pass
                    ? "border-emerald-200 bg-emerald-500 shadow-[0_0_36px_rgba(52,211,153,.75)]"
                    : "border-rose-200 bg-rose-600 shadow-[0_0_36px_rgba(244,63,94,.75)]",
                )}
                aria-label={result.pass ? "✓" : "✗"}
              >
                {result.pass ? "✓" : "✗"}
              </span>
              <p className="mt-2 font-mono text-[clamp(1.6rem,5.5dvh,2.4rem)] leading-none tabular-nums text-white">
                {(result.el / 1000).toFixed(2)}s
              </p>
              <p
                className={cn(
                  "mt-1.5 text-base font-black uppercase tracking-widest",
                  result.pass ? "text-emerald-300" : "text-rose-300",
                )}
              >
                {result.diff >= 0 ? "+" : "−"}
                {t3(lang, "l1Off").replace("{x}", Math.abs(result.diff / 1000).toFixed(2))}
              </p>
            </div>
          )}
        </div>

        <button
          data-kbd-primary
          aria-keyshortcuts="Space"
          onClick={() => { if (!paused) (phase === "result" ? finishRef.current?.() : tap()); }}
          className={cn(
            "font-heading mt-2 flex h-[clamp(6.5rem,30dvh,12rem)] w-[clamp(6.5rem,30dvh,12rem)] shrink-0 items-center justify-center rounded-full border-2 text-xl transition-transform active:scale-95",
            phase === "running"
              ? "animate-pulse-ring border-rose-400/60 bg-rose-500/15 text-rose-200"
              : phase === "result"
                ? result?.pass
                  ? "border-emerald-300/70 bg-emerald-500/20 text-emerald-100"
                  : "border-rose-400/70 bg-rose-600/20 text-rose-100"
                : "border-emerald-400/50 bg-emerald-400/10 text-emerald-200",
          )}
        >
          {phase === "idle"
            ? t3(lang, "start")
            : phase === "running"
              ? t3(lang, "tapBang")
              : result?.pass
                ? "✓"
                : "✗"}
        </button>
      </div>
    </LevelFrame>
  );
}
