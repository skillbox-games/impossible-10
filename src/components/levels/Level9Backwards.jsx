import { useEffect, useMemo, useRef, useState } from "react";
import { LevelFrame, TimerBar, useCountdown, useShiftOnResume } from "./shared";
import { backwardsWordsForMap } from "@/lib/gameData";
import { shuffle } from "@/lib/gameLogic";
import { cn } from "@/lib/utils";
import { useLang } from "@/lib/i18n";
import { t3 } from "@/lib/i18n3";

// v14: 5 words, each typed REVERSED (end→start), 20s total. One mistake = death.
// No answer reveal: typing gets NO per-letter feedback (no oracle to probe
// letter by letter), the fail text names only the word already on screen,
// and the reversed answer is never put into a message, placeholder, title
// or aria-label. The paid hint shows only the first letter (= the shown
// word's last letter). Guarded by audit §26.
export default function Level9Backwards({ rng, onDone, boost, hint, map = 1, paused = false }) {
  const lang = useLang();
  const TOTAL = Math.max(13000, 20000 - (map - 1) * 700);
  const startRef = useRef(performance.now());
  const doneRef = useRef(false);
  // Map tiers: easy words on Maps 1-3, medium 4-6, brutal 7+.
  // (Math.max(map, 4) here silently gave Maps 1-3 the medium list.)
  const words = useMemo(() => shuffle(rng, [...backwardsWordsForMap(map, lang)]).slice(0, 5), []);
  const [idx, setIdx] = useState(0);
  const [value, setValue] = useState("");
  const [wrong, setWrong] = useState(false);
  useShiftOnResume(paused, startRef);
  const inputRef = useRef(null);
  useEffect(() => { if (!paused) inputRef.current?.focus({ preventScroll: true }); }, [paused]);
  const word = words[idx];
  const reversed = word.split("").reverse().join("");
  const finish = (pass, why = "") => {
    if (doneRef.current) return;
    doneRef.current = true;
    onDone(pass, performance.now() - startRef.current, why);
  };
  const timer = useCountdown(TOTAL, () => finish(false, t3(lang, "l9FailTime").replace("{word}", word)), !paused, 0, boost);
  const submit = () => {
    if (paused || doneRef.current) return;
    if (!value.trim()) return;
    const clean = value.trim().toUpperCase().replace(/\s+/g, "");
    if (clean !== reversed) {
      setWrong(true);
      return finish(false, t3(lang, "l9FailWrong").replace("{word}", word));
    }
    if (idx + 1 >= words.length) return finish(true);
    setIdx(idx + 1);
    setValue("");
  };
  return (
    <LevelFrame prompt={t3(lang, "typeBackwards")} sub={t3(lang, "l9Sub").replace("{s}", (TOTAL / 1000).toFixed(0))}>
      <TimerBar timer={timer} className="mb-2" />
      <div className="mb-2 flex justify-center gap-1.5" aria-label={`${idx + 1}/5`}>
        {words.map((_, i) => (
          <span key={i} className={cn("h-2.5 w-8 rounded-full", i < idx ? "bg-emerald-400" : i === idx ? "bg-amber-300" : "bg-white/15")} />
        ))}
      </div>
      <p className="mb-2 text-center text-sm font-black text-white/70">{idx + 1} / 5</p>
      {hint > 0 && (
        <p className="mb-2 text-center text-sm font-bold uppercase tracking-wider text-amber-300">
          {t3(lang, "hintStartsWith").replace("{x}", reversed[0])}
        </p>
      )}
      <div dir="ltr" className="mb-3 flex items-center justify-center rounded-2xl border border-white/10 bg-white/[0.03] py-[clamp(1rem,4dvh,1.8rem)]">
        <span className="font-heading text-[clamp(1.9rem,7dvh,2.6rem)] leading-none tracking-[0.18em] text-white neon-text-soft">{word}</span>
      </div>
      <input dir="ltr" ref={inputRef} value={value} autoFocus disabled={paused}
        onChange={(e) => setValue(e.target.value.toUpperCase())}
        onKeyDown={(e) => e.key === "Enter" && submit()}
        autoComplete="off" autoCorrect="off" autoCapitalize="characters" spellCheck={false}
        placeholder={t3(lang, "reversedPlaceholder")}
        className={cn("h-[clamp(3.25rem,9dvh,4rem)] w-full rounded-xl border bg-white/[0.05] px-4 text-center font-mono text-2xl tracking-[0.15em] text-white placeholder:text-white/80 focus:outline-none focus:ring-2",
          wrong ? "border-rose-500 focus:ring-rose-500/30" : "border-white/15 focus:border-emerald-400/60 focus:ring-emerald-400/25")} />
      <button onClick={submit} className="font-heading mt-3 h-[clamp(3rem,8.5dvh,3.5rem)] w-full rounded-xl bg-emerald-400 text-base text-[#0a0714] transition-transform active:scale-95">
        {t3(lang, "lockItIn")}
      </button>
    </LevelFrame>
  );
}
