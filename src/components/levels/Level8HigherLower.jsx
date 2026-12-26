import { useRef, useState } from "react";
import { LevelFrame, TimerBar, useCountdown } from "./shared";
import { cn } from "@/lib/utils";
import { useLang } from "@/lib/i18n";
import { t3 } from "@/lib/i18n3";

// Number Line — skill, not luck: find the secret number with smart guesses.
// Every guess tells you HIGHER or LOWER, so halving the range always wins.
export default function Level8HigherLower({ rng, onDone, boost, map = 1 }) {
  const lang = useLang();
  const MAX = 75 + map * 35; // map1: 1-110 … map10: 1-425
  const GUESSES = Math.ceil(Math.log2(MAX)); // always winnable with middle guesses
  const startRef = useRef(performance.now());
  const doneRef = useRef(false);
  const [secret] = useState(() => 1 + Math.floor(rng() * MAX));
  const [value, setValue] = useState(Math.round(MAX / 2));
  const [history, setHistory] = useState([]); // {n, dir: 'higher'|'lower'}
  const [lo, setLo] = useState(1);
  const [hi, setHi] = useState(MAX);
  const [msg, setMsg] = useState(null);

  const finish = (pass, why = "", force=false) => {
    if (doneRef.current && !force) return;
    doneRef.current = true;
    onDone(pass, performance.now() - startRef.current, why);
  };

  const TOTAL = Math.max(15000, 30000 - (map - 1) * 1800);
  const timer = useCountdown(TOTAL, () => finish(false, t3(lang, "l8Fail").replace("{n}", secret)), true, 0, boost);
  const left = GUESSES - history.length;
  const guess = () => {
    if (doneRef.current) return;
    const n = Math.min(hi, Math.max(lo, Math.round(value) || lo));
    if (n === secret) {
      doneRef.current = true;
      setMsg({ ok: true, text: t3(lang, "l8Found").replace("{n}", secret).replace("{g}", history.length + 1) });
      window.setTimeout(() => finish(true,"",true), 900);
      return;
    }
    const dir = secret > n ? "higher" : "lower";
    const nextHistory = [...history, { n, dir }];
    setHistory(nextHistory);
    if (dir === "higher") setLo(n + 1); else setHi(n - 1);
    setValue(Math.round(((dir === "higher" ? n + 1 : lo) + (dir === "higher" ? hi : n - 1)) / 2));
    const dist = Math.abs(secret - n);
    const heat = t3(lang, dist <= MAX * 0.05 ? "heatClose" : dist <= MAX * 0.15 ? "heatWarm" : dist <= MAX * 0.3 ? "heatCold" : "heatFreezing");
    setMsg({ ok: false, text: t3(lang, dir === "higher" ? "secretHigher" : "secretLower").replace("{heat}", heat).replace("{n}", n) });
    if (nextHistory.length >= GUESSES) {
      doneRef.current = true;
      window.setTimeout(() => finish(false,
        t3(lang, "l8Fail").replace("{n}", secret), true), 1200);
    }
  };

  const pct = (n) => ((n - 1) / (MAX - 1)) * 100;

  return (
    <LevelFrame prompt={t3(lang, "l8Prompt")}
      sub={t3(lang, "l8Sub").replace("{n}", MAX).replace("{g}", GUESSES)}>
      <TimerBar timer={timer} className="mb-2" />
      <div className="panel-cartoon p-3.5 sm:p-5">
        <div className="flex items-center justify-between font-extrabold text-indigo-950">
          <span>{t3(lang, "guessesLeft")} {"●".repeat(Math.max(0, left))}{"○".repeat(history.length)}</span>
          <span className="rounded-full bg-indigo-100 px-3 py-1 text-sm">{t3(lang, "range").replace("{x}", lo).replace("{y}", hi)}</span>
        </div>

        {/* number line with guess markers */}
        <div className="relative mx-2 mb-1 mt-6 h-4 rounded-full border-2 border-indigo-950/20 bg-gradient-to-r from-sky-300 via-emerald-300 to-amber-300">
          <div className="absolute top-0 h-full rounded-full bg-indigo-950/25"
            style={{ left: `${pct(lo)}%`, width: `${Math.max(0, pct(hi) - pct(lo))}%` }} />
          {history.map((h, i) => (
            <span key={i} title={`${h.n}`}
              className="absolute -top-6 -translate-x-1/2 text-lg" style={{ left: `${pct(h.n)}%` }}>
              {h.dir === "higher" ? "⬆️" : "⬇️"}
            </span>
          ))}
          <span className="absolute -top-2.5 h-8 w-2 -translate-x-1/2 rounded bg-indigo-950 shadow"
            style={{ left: `${pct(Math.min(hi, Math.max(lo, value)))}%` }} />
        </div>
        <div className="flex justify-between text-sm font-black text-indigo-900/60">
          <span>1</span><span>{MAX}</span>
        </div>

        <div className="mt-2 flex items-center justify-center gap-3">
          <button onClick={() => setValue((v) => Math.max(lo, v - 1))} aria-label={t3(lang, "minusOne")}
            className="btn-3d btn-blue h-12 w-12 text-2xl">−</button>
          <input type="number" inputMode="numeric" value={value} min={lo} max={hi}
            onChange={(e) => setValue(Number(e.target.value))}
            aria-label={t3(lang, "yourGuess")}
            className="font-heading h-[clamp(3rem,9dvh,4rem)] w-28 rounded-2xl border-4 border-indigo-950/20 bg-white text-center text-[clamp(1.8rem,6dvh,2.4rem)] font-black text-indigo-950" />
          <button onClick={() => setValue((v) => Math.min(hi, v + 1))} aria-label={t3(lang, "plusOne")}
            className="btn-3d btn-blue h-12 w-12 text-2xl">+</button>
        </div>
        <input type="range" min={lo} max={hi} value={Math.min(hi, Math.max(lo, value))}
          onChange={(e) => setValue(Number(e.target.value))}
          aria-label={t3(lang, "slideGuess")} className="mt-2 w-full accent-emerald-500" />

        <button onClick={guess} className="btn-3d btn-green mt-2 h-[clamp(3rem,8.5dvh,3.5rem)] w-full text-2xl">
          {t3(lang, "guessBtn").replace("{n}", Math.min(hi, Math.max(lo, Math.round(value) || lo)))}
        </button>

        <div className="mt-1.5 flex min-h-6 items-center justify-center text-center" aria-live="polite">
          {msg && (
            <p className={cn("animate-pop-in text-lg font-black", msg.ok ? "text-emerald-600" : "text-indigo-950")}>
              {msg.text}
            </p>
          )}
          {!msg && <p className="font-bold text-indigo-900/60">{t3(lang, "smartMiddle")}</p>}
        </div>
      </div>
    </LevelFrame>
  );
}
