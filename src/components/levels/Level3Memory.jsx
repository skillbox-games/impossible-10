import { useEffect, useMemo, useRef, useState } from "react";
import { LevelFrame, TimerBar, useCountdown, usePausableTimers, useShiftOnResume } from "./shared";
import { cn } from "@/lib/utils";
import { useLang } from "@/lib/i18n";
import { t3 } from "@/lib/i18n3";
import { t4 } from "@/lib/i18n4";
import { fr } from "@/lib/firstRun";



export default function Level3Memory({ rng, onDone, boost, hint, map = 1, firstRun = false, paused = false }) {
  const lang = useLang();
  // v14.2: back to a fair 7 digits on every map (never 8+); later maps
  // only trim the time a little.
  const LENGTH = 7;
  const TOTAL = Math.max(8000, 12000 - (map - 1) * 450);
  const SHOW = Math.max(1600, 2500 - (map - 1) * 100);
  const code = useMemo(
    () => Array.from({ length: LENGTH }, () => Math.floor(rng() * 10)).join(""),
    [],
  );
  const startRef = useRef(performance.now());
  const doneRef = useRef(false);
  const [phase, setPhase] = useState("show");
  const [entry, setEntry] = useState("");
  const [shake, setShake] = useState(false);
  // Memorize window cannot be stretched by pausing: the show timer
  // freezes and the opaque pause overlay hides the code.
  const timers = usePausableTimers(paused);
  useShiftOnResume(paused, startRef);
  const pausedRef = useRef(paused); pausedRef.current = paused;

  useEffect(() => {
    const t = timers.later(SHOW, () => setPhase("type"));
    return () => timers.clear(t);
  }, []);

  const finish = (pass, why = "") => {
    if (doneRef.current) return;
    doneRef.current = true;
    onDone(pass, performance.now() - startRef.current, why);
  };

  const timer = useCountdown(
    TOTAL,
    () => finish(false, t3(lang, "l3FailTime").replace("{code}", code)),
    phase === "type" && !paused,
    0,
    boost,
  );

  // Physical keyboard: digits type, Backspace erases (type phase only).
  const pressRef = useRef(null);
  useEffect(() => {
    const onKey = (e) => {
      if (pausedRef.current || e.metaKey || e.ctrlKey || e.altKey) return;
      if (/^[0-9]$/.test(e.key)) pressRef.current?.(e.key);
      else if (e.key === "Backspace") setEntry((v) => v.slice(0, -1));
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const press = (digit) => {
    if (paused || doneRef.current || phase !== "type") return;
    const next = (entry + digit).slice(0, LENGTH);
    setEntry(next);
    if (next.length === LENGTH) {
      if (next === code) {
        finish(true);
      } else {
        setShake(true);
        finish(false, t3(lang, "l3FailWrong").replace("{code}", code).replace("{entry}", next));
      }
    }
  };

  pressRef.current = press;
  return (
    <LevelFrame prompt={phase === "show" ? t3(lang, "memorize") : t3(lang, "typeCode")} sub={phase === "show" ? t3(lang, "l3SubShow").replace("{n}", LENGTH).replace("{s}", (SHOW / 1000).toFixed(1)) : t3(lang, "l3SubType").replace("{s}", (TOTAL / 1000).toFixed(0))} coach={firstRun && phase === "show" ? `${fr(lang, "coach")}: ${fr(lang, "tip3")}` : undefined}>
      {phase === "show" ? (
        <div dir="ltr" className="flex flex-wrap justify-center gap-1.5">
          {code.split("").map((d, i) => (
            <span
              key={i}
              className="font-heading flex h-[clamp(3rem,9dvh,4rem)] w-[clamp(2.1rem,7.5vw,3rem)] items-center justify-center rounded-xl border border-emerald-400/40 bg-emerald-400/10 text-[clamp(1.5rem,5dvh,1.9rem)] text-emerald-300 neon-text-soft"
            >
              {d}
            </span>
          ))}
        </div>
      ) : (
        <div className={cn(shake && "animate-shake")}>
          <TimerBar timer={timer} className="mb-3" />
          {hint > 0 && (
            <p className="mb-2 text-center text-sm font-bold uppercase tracking-wider text-amber-300">
              {t3(lang, "hintStartsWith").replace("{x}", code.slice(0, 2))}
            </p>
          )}
          <div dir="ltr" className="mb-3 flex flex-wrap justify-center gap-1.5">
            {Array.from({ length: LENGTH }).map((_, i) => (
              <span
                key={i}
                className={cn(
                  "flex h-[clamp(2.4rem,7dvh,3rem)] w-[clamp(1.8rem,6.5vw,2.25rem)] items-center justify-center rounded-lg border text-xl font-bold",
                  entry[i]
                    ? "border-white/25 bg-white/10 text-white"
                    : "border-white/10 bg-white/[0.02] text-white/20",
                )}
              >
                {entry[i] || "•"}
              </span>
            ))}
          </div>
          <div dir="ltr" className="grid grid-cols-3 gap-2">
            {["1", "2", "3", "4", "5", "6", "7", "8", "9"].map((d) => (
              <Key key={d} onClick={() => press(d)}>
                {d}
              </Key>
            ))}
            <Key onClick={() => setEntry((e) => e.slice(0, -1))} muted label={t4(lang, "a11y_backspace")}>
              ⌫
            </Key>
            <Key onClick={() => press("0")}>0</Key>
            <Key onClick={() => setEntry("")} muted>
              {t3(lang, "clear")}
            </Key>
          </div>
        </div>
      )}
    </LevelFrame>
  );
}

function Key({ children, onClick, muted, label }) {
  return (
    <button
      onClick={onClick}
      aria-label={label}
      className={cn(
        "font-heading h-[clamp(2.75rem,8dvh,3.5rem)] rounded-xl border text-lg transition-transform active:scale-95",
        muted
          ? "border-white/10 bg-white/[0.02] text-white/40"
          : "border-white/15 bg-white/[0.06] text-white",
      )}
    >
      {children}
    </button>
  );
}