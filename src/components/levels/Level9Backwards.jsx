import { useMemo, useRef, useState } from "react";
import { LevelFrame, TimerBar, useCountdown } from "./shared";
import { backwardsWordsForMap } from "@/lib/gameData";
import { pick } from "@/lib/gameLogic";
import { cn } from "@/lib/utils";
import { useLang } from "@/lib/i18n";
import { t3 } from "@/lib/i18n3";



export default function Level9Backwards({ rng, onDone, boost, hint, map = 1 }) {
  const lang = useLang();
  const TOTAL = map <= 3 ? 14000 : map <= 6 ? 10000 : Math.max(3200, 8000 - (map - 7) * 900);
  const startRef = useRef(performance.now());
  const doneRef = useRef(false);
  const word = useMemo(() => pick(rng, backwardsWordsForMap(map)), []);
  const reversed = word; // v12: type left-to-right normally, not reversed
  const [value, setValue] = useState("");
  const [wrong, setWrong] = useState(false);

  const finish = (pass, why = "") => {
    if (doneRef.current) return;
    doneRef.current = true;
    onDone(pass, performance.now() - startRef.current, why);
  };

  const timer = useCountdown(
    TOTAL,
    () => finish(false, t3(lang, "l9FailTime").replace("{word}", word).replace("{rev}", reversed)),
    true,
    0,
    boost,
  );

  const submit = () => {
    if (doneRef.current) return;
    const clean = value.trim().toUpperCase().replace(/\s+/g, "");
    if (clean === reversed) return finish(true);
    setWrong(true);
    finish(false, t3(lang, "l9FailWrong").replace("{word}", word).replace("{rev}", reversed));
  };

  return (
    <LevelFrame prompt={t3(lang, "typeBackwards")} sub={t3(lang, "l9Sub").replace("{s}", (TOTAL / 1000).toFixed(0))}>
      <TimerBar timer={timer} className="mb-2" />
      {hint > 0 && (
        <p className="mb-3 text-center text-sm font-bold uppercase tracking-wider text-amber-300">
          {t3(lang, "hintStartsWith").replace("{x}", reversed[0])}
        </p>
      )}

      <div dir="ltr" className="mb-4 flex items-center justify-center rounded-2xl border border-white/10 bg-white/[0.03] py-[clamp(1.1rem,4.5dvh,2rem)]">
        <span className="font-heading text-[clamp(1.9rem,7dvh,2.6rem)] leading-none tracking-[0.18em] text-white neon-text-soft">
          {word}
        </span>
      </div>

      <input
        dir="ltr"
        value={value}
        onChange={(e) => setValue(e.target.value.toUpperCase())}
        onKeyDown={(e) => e.key === "Enter" && submit()}
        autoComplete="off"
        autoCapitalize="characters"
        spellCheck={false}
        placeholder={t3(lang, "reversedPlaceholder")}
        className={cn(
          "h-[clamp(3.25rem,9dvh,4rem)] w-full rounded-xl border bg-white/[0.05] px-4 text-center font-mono text-2xl tracking-[0.15em] text-white placeholder:text-white/20 focus:outline-none focus:ring-2",
          wrong
            ? "border-rose-500 focus:ring-rose-500/30"
            : "border-white/15 focus:border-emerald-400/60 focus:ring-emerald-400/25",
        )}
      />

      <button
        onClick={submit}
        className="font-heading mt-3 h-[clamp(3rem,8.5dvh,3.5rem)] w-full rounded-xl bg-emerald-400 text-base text-[#0a0714] transition-transform active:scale-95"
      >
        {t3(lang, "lockItIn")}
      </button>
    </LevelFrame>
  );
}