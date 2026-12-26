import { useEffect, useMemo, useRef, useState } from "react";
import { LevelFrame, TimerBar, useCountdown } from "./shared";
import { cn } from "@/lib/utils";



export default function Level3Memory({ rng, onDone, boost, hint, map = 1 }) {
  const LENGTH = Math.min(12, 7 + Math.floor(map / 2));
  const TOTAL = Math.max(4500, 10000 - (map - 1) * 650);
  const SHOW = Math.max(800, 2000 - (map - 1) * 140);
  const code = useMemo(
    () => Array.from({ length: LENGTH }, () => Math.floor(rng() * 10)).join(""),
    [],
  );
  const startRef = useRef(performance.now());
  const doneRef = useRef(false);
  const [phase, setPhase] = useState("show");
  const [entry, setEntry] = useState("");
  const [shake, setShake] = useState(false);

  useEffect(() => {
    const t = window.setTimeout(() => setPhase("type"), SHOW);
    return () => window.clearTimeout(t);
  }, []);

  const finish = (pass, why = "") => {
    if (doneRef.current) return;
    doneRef.current = true;
    onDone(pass, performance.now() - startRef.current, why);
  };

  const remaining = useCountdown(
    TOTAL,
    () => finish(false, `Time ran out. The code was ${code}.`),
    phase === "type",
    0,
    boost,
  );

  const press = (digit) => {
    if (doneRef.current || phase !== "type") return;
    const next = (entry + digit).slice(0, LENGTH);
    setEntry(next);
    if (next.length === LENGTH) {
      if (next === code) {
        finish(true);
      } else {
        setShake(true);
        finish(false, `The code was ${code} — you typed ${next}.`);
      }
    }
  };

  return (
    <LevelFrame prompt={phase === "show" ? "Memorize this" : "Type the code"} sub={phase === "show" ? `${LENGTH} digits, ${(SHOW/1000).toFixed(1)} seconds. No screenshots.` : `From memory. You have ${(TOTAL/1000).toFixed(0)}s.`}>
      {phase === "show" ? (
        <div className="flex justify-center gap-2">
          {code.split("").map((d, i) => (
            <span
              key={i}
              className="font-heading flex h-16 w-12 items-center justify-center rounded-xl border border-emerald-400/40 bg-emerald-400/10 text-3xl text-emerald-300 neon-text-soft"
            >
              {d}
            </span>
          ))}
        </div>
      ) : (
        <div className={cn(shake && "animate-shake")}>
          <TimerBar remaining={remaining} total={TOTAL} className="mb-5" />
          {hint > 0 && (
            <p className="mb-3 text-center text-sm font-bold uppercase tracking-wider text-amber-300">
              Hint: starts with {code.slice(0, 2)}
            </p>
          )}
          <div className="mb-5 flex justify-center gap-2">
            {Array.from({ length: LENGTH }).map((_, i) => (
              <span
                key={i}
                className={cn(
                  "flex h-12 w-9 items-center justify-center rounded-lg border text-xl font-bold",
                  entry[i]
                    ? "border-white/25 bg-white/10 text-white"
                    : "border-white/10 bg-white/[0.02] text-white/20",
                )}
              >
                {entry[i] || "•"}
              </span>
            ))}
          </div>
          <div className="grid grid-cols-3 gap-2.5">
            {["1", "2", "3", "4", "5", "6", "7", "8", "9"].map((d) => (
              <Key key={d} onClick={() => press(d)}>
                {d}
              </Key>
            ))}
            <Key onClick={() => setEntry((e) => e.slice(0, -1))} muted>
              ⌫
            </Key>
            <Key onClick={() => press("0")}>0</Key>
            <Key onClick={() => setEntry("")} muted>
              CLR
            </Key>
          </div>
        </div>
      )}
    </LevelFrame>
  );
}

function Key({ children, onClick, muted }) {
  return (
    <button
      onClick={onClick}
      className={cn(
        "font-heading h-14 rounded-xl border text-lg transition-all active:scale-95",
        muted
          ? "border-white/10 bg-white/[0.02] text-white/40"
          : "border-white/15 bg-white/[0.06] text-white",
      )}
    >
      {children}
    </button>
  );
}