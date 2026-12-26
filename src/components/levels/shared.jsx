import { useEffect, useRef, useState } from "react";
import { cn } from "@/lib/utils";

export function useCountdown(totalMs, onExpire, running = true, resetKey = 0, boost = 0) {
  const [remaining, setRemaining] = useState(totalMs);
  const cbRef = useRef(onExpire);
  cbRef.current = onExpire;
  const deadlineRef = useRef(0);
  const lastBoost = useRef(boost);

  useEffect(() => {
    if (!running) return;
    deadlineRef.current = performance.now() + totalMs;
    setRemaining(totalMs);
    let raf = 0;
    const tick = () => {
      const left = deadlineRef.current - performance.now();
      setRemaining(Math.max(0, left));
      if (left <= 0) {
        cbRef.current?.();
        return;
      }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [totalMs, running, resetKey]);

  useEffect(() => {
    if (boost === lastBoost.current) return;
    lastBoost.current = boost;
    if (running) deadlineRef.current += 5000;
  }, [boost, running]);

  return remaining;
}

export function TimerBar({ remaining, total, className }) {
  const pct = Math.max(0, Math.min(1, remaining / total));
  const secs = Math.max(0, remaining / 1000);
  const urgent = secs <= 3;
  return (
    <div className={cn("w-full", className)} dir="ltr" aria-label={`${secs.toFixed(1)} seconds left`}>
      <div className="mb-1 flex items-center justify-between">
        <span className={cn("font-heading text-2xl font-extrabold tabular-nums text-outline-sm", urgent ? "animate-pulse text-rose-400" : "text-white")}>
          ⏱️ {secs.toFixed(1)}s
        </span>
        {urgent && <span className="animate-pulse text-2xl">⚠️</span>}
      </div>
      <div className="h-4 w-full overflow-hidden rounded-full border-2 border-white/40 bg-black/40">
        <div
          className={cn("h-full rounded-full transition-[width] duration-100 ease-linear", urgent ? "bg-rose-500" : pct < 0.5 ? "bg-amber-400 bar-shine" : "bg-emerald-400 bar-shine")}
          style={{ width: `${pct * 100}%` }}
        />
      </div>
    </div>
  );
}

export function LevelFrame({ prompt, sub, children, className }) {
  return (
    <div className={cn("flex w-full flex-col items-center", className)}>
      {prompt && (
        <h2 className="font-heading max-w-xs text-center text-2xl leading-tight text-white">
          {prompt}
        </h2>
      )}
      {sub && <p className="mt-2 max-w-xs text-center text-sm text-white/45">{sub}</p>}
      <div className="mt-6 w-full">{children}</div>
    </div>
  );
}