import { useEffect, useRef, useState } from "react";
import { LevelFrame } from "./shared";
import { cn } from "@/lib/utils";



export default function Level1Timing({ onDone, map = 1 }) {
  const TARGET = 5000 + (map - 1) * 600;
  const TOLERANCE = Math.max(60, 250 - (map - 1) * 22);
  const [phase, setPhase] = useState("idle");
  const [display, setDisplay] = useState(0);
  const [diff, setDiff] = useState(null);
  const startRef = useRef(0);
  const rafRef = useRef(0);
  const doneRef = useRef(false);

  useEffect(() => () => cancelAnimationFrame(rafRef.current), []);

  const begin = () => {
    setPhase("running");
    startRef.current = performance.now();
    const tick = () => {
      const el = performance.now() - startRef.current;
      setDisplay(el);
      if (el < Math.max(1200, 3000 - (map - 1) * 220)) rafRef.current = requestAnimationFrame(tick);
    };
    rafRef.current = requestAnimationFrame(tick);
  };

  const tap = () => {
    if (phase === "idle") return begin();
    if (phase !== "running" || doneRef.current) return;
    doneRef.current = true;
    cancelAnimationFrame(rafRef.current);
    const el = performance.now() - startRef.current;
    const d = el - TARGET;
    setDiff(d);
    setDisplay(el);
    setPhase("result");
    const pass = Math.abs(d) <= TOLERANCE;
    const off = (Math.abs(d) / 1000).toFixed(2);
    const why = `You tapped at ${(el / 1000).toFixed(2)}s — ${off}s ${d > 0 ? "late" : "early"}. The window was ${(TARGET/1000).toFixed(2)} ± ${(TOLERANCE/1000).toFixed(2)}s.`;
    window.setTimeout(() => onDone(pass, el, pass ? "" : why), 1400);
  };

  const pass = diff !== null && Math.abs(diff) <= TOLERANCE;
  const visible = phase === "running" && display < Math.max(700, 2000 - (map - 1) * 160);

  return (
    <LevelFrame
      prompt={`Tap at exactly ${(TARGET/1000).toFixed(2)} seconds`}
      sub={phase === "idle" ? "The timer vanishes fast. Trust your gut." : `±${(TOLERANCE/1000).toFixed(2)}s window. Map ${map} mercy: none.`}
    >
      <div className="flex flex-col items-center">
        <div className="mb-8 flex h-24 items-center justify-center">
          {phase === "idle" && (
            <p className="font-mono text-5xl text-white/20">5.00</p>
          )}
          {phase === "running" && (
            <p
              className={cn(
                "font-mono text-5xl tabular-nums transition-opacity",
                visible ? "text-emerald-300 neon-text" : "text-white/15",
              )}
            >
              {visible ? (display / 1000).toFixed(2) : "· · ·"}
            </p>
          )}
          {phase === "result" && (
            <div className="animate-pop-in text-center">
              <p className="font-mono text-4xl tabular-nums text-white">
                {(display / 1000).toFixed(2)}s
              </p>
              <p
                className={cn(
                  "mt-2 text-sm font-bold uppercase tracking-widest",
                  pass ? "text-emerald-400" : "text-rose-400",
                )}
              >
                {diff >= 0 ? "+" : "−"}
                {Math.abs(diff / 1000).toFixed(2)}s off
              </p>
            </div>
          )}
        </div>

        <button
          onClick={tap}
          disabled={phase === "result"}
          className={cn(
            "font-heading flex h-44 w-44 items-center justify-center rounded-full border-2 text-xl transition-all active:scale-95",
            phase === "running"
              ? "border-rose-400/60 bg-rose-500/15 text-rose-200 animate-pulse-ring"
              : "border-emerald-400/50 bg-emerald-400/10 text-emerald-200",
            phase === "result" && "opacity-50",
          )}
        >
          {phase === "idle" ? "START" : phase === "running" ? "TAP!" : "…"}
        </button>
      </div>
    </LevelFrame>
  );
}