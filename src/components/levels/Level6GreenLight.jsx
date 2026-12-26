import { useEffect, useRef, useState } from "react";
import { LevelFrame } from "./shared";
import { cn } from "@/lib/utils";

const FAKE_COLORS = ["#ff3b5c", "#3b82ff", "#ffd23b", "#a855f7", "#7ee787", "#2ea043", "#00b894"];

export default function Level6GreenLight({ rng, onDone, map = 1 }) {
  const LIMIT = Math.max(220, 450 - (map - 1) * 26);
  const startRef = useRef(performance.now());
  const greenAt = useRef(0);
  const doneRef = useRef(false);
  const [phase, setPhase] = useState("wait");
  const [flash, setFlash] = useState(null);
  const [reaction, setReaction] = useState(null);

  useEffect(() => {
    const timers = [];
    const fakes = 3 + map + Math.floor(rng() * 4);
    let t = 700;
    for (let i = 0; i < fakes; i++) {
      const color = FAKE_COLORS[Math.floor(rng() * FAKE_COLORS.length)];
      timers.push(window.setTimeout(() => setFlash(color), t));
      timers.push(window.setTimeout(() => setFlash(null), t + 240));
      t += 380 + Math.floor(rng() * 520);
    }
    timers.push(
      window.setTimeout(() => {
        setFlash(null);
        setPhase("green");
        greenAt.current = performance.now();
      }, t + 320),
    );
    return () => timers.forEach((id) => window.clearTimeout(id));
  }, []);

  const finish = (pass, why = "") => {
    if (doneRef.current) return;
    doneRef.current = true;
    onDone(pass, performance.now() - startRef.current, why);
  };

  const tap = () => {
    if (doneRef.current) return;
    if (phase !== "green") {
      setPhase("early");
      finish(
        false,
        "You tapped before green. Every other flash is bait — only the green one counts.",
      );
      return;
    }
    const ms = performance.now() - greenAt.current;
    setReaction(ms);
    setPhase("done");
    if (ms > LIMIT) finish(false, `Green means NOW: ${Math.round(ms)}ms is too slow. You need under ${LIMIT}ms.`);
    else finish(true);
  };

  const bg = phase === "green" ? "#00e58a" : flash;

  return (
    <LevelFrame prompt="Tap ONLY on green" sub={`Fake greens everywhere. Real green = tap in under ${LIMIT}ms.`}>
      <button
        onClick={tap}
        disabled={phase === "done"}
        className={cn(
          "font-heading relative flex h-72 w-full flex-col items-center justify-center overflow-hidden rounded-3xl border-2 transition-colors duration-150",
          phase === "green"
            ? "border-emerald-300 text-[#04140e]"
            : "border-white/15 bg-white/[0.04] text-white",
        )}
        style={bg ? { backgroundColor: bg, borderColor: bg } : undefined}
      >
        <span className="text-3xl uppercase tracking-tight">
          {phase === "green"
            ? "TAP!"
            : phase === "early"
              ? "TOO EARLY"
              : phase === "done"
                ? "NICE"
                : "WAIT…"}
        </span>
        <span
          className={cn(
            "mt-2 text-xs font-bold uppercase tracking-[0.25em]",
            phase === "green" ? "text-[#04140e]/70" : "text-white/45",
          )}
        >
          {phase === "green"
            ? "NOW"
            : phase === "early"
              ? "You tapped a lie"
              : phase === "done"
                ? `${Math.round(reaction || 0)} ms reaction`
                : "do not tap"}
        </span>
        {phase === "wait" && (
          <span className="absolute bottom-6 text-2xl opacity-40">🫥</span>
        )}
      </button>
      {phase === "done" && reaction && (
        <p className="animate-pop-in mt-4 text-center text-sm text-emerald-300">
          {reaction < 300 ? "Inhuman. Respect." : reaction < 550 ? "Sharp reflexes." : "You hesitated. It counted."}
        </p>
      )}
    </LevelFrame>
  );
}