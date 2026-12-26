import { useEffect, useRef, useState } from "react";
import { LevelFrame } from "./shared";
import { cn } from "@/lib/utils";
import { useLang } from "@/lib/i18n";
import { t3 } from "@/lib/i18n3";

// v13: elapsed time is painted by direct DOM writes from rAF (no setState per
// frame), so the counter is perfectly smooth and matches real time. Result
// gets a big ✓/✗ badge that stays ~1.9s so success/fail is unmistakable.
export default function Level1Timing({ onDone, map = 1 }) {
  const lang = useLang();
  const TARGET = 5000 + (map - 1) * 600;
  const TOLERANCE = Math.max(60, 250 - (map - 1) * 22);
  const [phase, setPhase] = useState("idle");
  const [result, setResult] = useState(null); // {el, diff, pass}
  const startRef = useRef(0);
  const rafRef = useRef(0);
  const doneRef = useRef(false);
  const numRef = useRef(null);
  const barRef = useRef(null);

  useEffect(() => () => cancelAnimationFrame(rafRef.current), []);

  const visibleMs = Math.max(700, 2000 - (map - 1) * 160);

  const paint = (el) => {
    if (numRef.current) {
      numRef.current.textContent =
        el < visibleMs ? (el / 1000).toFixed(2) : "· · ·";
      numRef.current.style.color = el < visibleMs ? "#6ee7b7" : "rgba(255,255,255,.18)";
    }
    if (barRef.current) {
      const pct = Math.max(0, Math.min(1, 1 - el / TARGET));
      barRef.current.style.transform = `scaleX(${pct})`;
      barRef.current.style.background =
        TARGET - el <= 1000 ? "#f43f5e" : pct < 0.5 ? "#fbbf24" : "#34d399";
    }
  };

  const begin = () => {
    setPhase("running");
    startRef.current = performance.now();
    const tick = () => {
      const el = performance.now() - startRef.current;
      paint(el);
      if (el < TARGET + 2000 && !doneRef.current)
        rafRef.current = requestAnimationFrame(tick);
    };
    rafRef.current = requestAnimationFrame(tick);
  };

  const tap = () => {
    if (phase === "idle") return begin();
    if (phase !== "running" || doneRef.current) return;
    doneRef.current = true;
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
    // Hold the ✓/✗ feedback long enough to read it before moving on.
    window.setTimeout(() => onDone(pass, el, pass ? "" : why), 1900);
  };

  return (
    <LevelFrame
      prompt={t3(lang, "l1Prompt").replace("{x}", (TARGET / 1000).toFixed(2))}
      sub={
        phase === "idle"
          ? t3(lang, "l1SubIdle")
          : t3(lang, "l1SubRun").replace("{x}", (TOLERANCE / 1000).toFixed(2)).replace("{n}", map)
      }
    >
      {/* countdown bar toward the target moment */}
      <div dir="ltr" className="mb-3 w-full shrink-0" aria-hidden="true">
        <div className="relative h-3.5 w-full overflow-hidden rounded-full border-2 border-white/40 bg-black/40">
          <div
            ref={barRef}
            className="absolute inset-0 origin-left rounded-full will-change-transform"
            style={{ transform: "scaleX(1)", background: "#34d399" }}
          />
        </div>
      </div>

      <div className="flex min-h-0 flex-1 flex-col items-center justify-center">
        {/* fixed-height stage: number / result never shift the button */}
        <div className="flex h-[clamp(5.5rem,24dvh,10rem)] shrink-0 items-center justify-center">
          {phase === "idle" && (
            <p className="font-mono text-[clamp(2.6rem,9dvh,3.6rem)] leading-none text-white/25 tabular-nums">
              {(TARGET / 1000).toFixed(2)}
            </p>
          )}
          {phase === "running" && (
            <p
              ref={numRef}
              className="font-mono text-[clamp(2.6rem,9dvh,3.6rem)] leading-none tabular-nums neon-text"
              style={{ color: "#6ee7b7" }}
            >
              0.00
            </p>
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
          onClick={tap}
          disabled={phase === "result"}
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
