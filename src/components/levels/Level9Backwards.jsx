import { useMemo, useRef, useState } from "react";
import { LevelFrame, TimerBar, useCountdown } from "./shared";
import { backwardsWordsForMap } from "@/lib/gameData";
import { pick } from "@/lib/gameLogic";
import { cn } from "@/lib/utils";



export default function Level9Backwards({ rng, onDone, boost, hint, map = 1 }) {
  const TOTAL = map <= 3 ? 14000 : map <= 6 ? 10000 : Math.max(3200, 8000 - (map - 7) * 900);
  const startRef = useRef(performance.now());
  const doneRef = useRef(false);
  const word = useMemo(() => pick(rng, backwardsWordsForMap(map)), []);
  const reversed = useMemo(() => word.split("").reverse().join(""), [word]);
  const [value, setValue] = useState("");
  const [wrong, setWrong] = useState(false);

  const finish = (pass, why = "") => {
    if (doneRef.current) return;
    doneRef.current = true;
    onDone(pass, performance.now() - startRef.current, why);
  };

  const remaining = useCountdown(
    TOTAL,
    () => finish(false, `Time ran out. ${word} reversed is ${reversed}.`),
    true,
    0,
    boost,
  );

  const submit = () => {
    if (doneRef.current) return;
    const clean = value.trim().toUpperCase().replace(/\s+/g, "");
    if (clean === reversed) return finish(true);
    setWrong(true);
    finish(false, `${word} reversed is ${reversed}.`);
  };

  return (
    <LevelFrame prompt="Type it BACKWARDS" sub={`Exactly reversed. ${(TOTAL/1000).toFixed(0)} seconds. One shot.`}>
      <TimerBar remaining={remaining} total={TOTAL} className="mb-3" />
      {hint > 0 && (
        <p className="mb-3 text-center text-sm font-bold uppercase tracking-wider text-amber-300">
          Hint: starts with {reversed[0]}
        </p>
      )}

      <div className="mb-6 flex items-center justify-center rounded-2xl border border-white/10 bg-white/[0.03] py-8">
        <span className="font-heading text-4xl tracking-[0.18em] text-white neon-text-soft">
          {word}
        </span>
      </div>

      <input
        value={value}
        onChange={(e) => setValue(e.target.value.toUpperCase())}
        onKeyDown={(e) => e.key === "Enter" && submit()}
        autoFocus
        autoComplete="off"
        autoCapitalize="characters"
        spellCheck={false}
        placeholder="reversed…"
        className={cn(
          "h-16 w-full rounded-xl border bg-white/[0.05] px-4 text-center font-mono text-2xl tracking-[0.15em] text-white placeholder:text-white/20 focus:outline-none focus:ring-2",
          wrong
            ? "border-rose-500 focus:ring-rose-500/30"
            : "border-white/15 focus:border-emerald-400/60 focus:ring-emerald-400/25",
        )}
      />

      <button
        onClick={submit}
        className="font-heading mt-4 h-14 w-full rounded-xl bg-emerald-400 text-base text-[#0a0714] transition-all active:scale-95"
      >
        LOCK IT IN
      </button>
    </LevelFrame>
  );
}