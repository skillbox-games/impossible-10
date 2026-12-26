import { useRef, useState } from "react";
import { LevelFrame } from "./shared";
import { cn } from "@/lib/utils";

// Number Line — skill, not luck: find the secret number with smart guesses.
// Every guess tells you HIGHER or LOWER, so halving the range always wins.
export default function Level8HigherLower({ rng, onDone, map = 1 }) {
  const MAX = 50 + map * 25; // map1: 1-75 … map10: 1-300
  const GUESSES = Math.ceil(Math.log2(MAX)) + (map >= 7 ? 0 : 1); // always winnable with middle guesses
  const startRef = useRef(performance.now());
  const doneRef = useRef(false);
  const [secret] = useState(() => 1 + Math.floor(rng() * MAX));
  const [value, setValue] = useState(Math.round(MAX / 2));
  const [history, setHistory] = useState([]); // {n, dir: 'higher'|'lower'}
  const [lo, setLo] = useState(1);
  const [hi, setHi] = useState(MAX);
  const [msg, setMsg] = useState(null);

  const finish = (pass, why = "") => {
    if (doneRef.current) return;
    doneRef.current = true;
    onDone(pass, performance.now() - startRef.current, why);
  };

  const left = GUESSES - history.length;
  const guess = () => {
    if (doneRef.current) return;
    const n = Math.min(hi, Math.max(lo, Math.round(value) || lo));
    if (n === secret) {
      setMsg({ ok: true, text: `🎯 ${secret}! You found it in ${history.length + 1} guesses!` });
      window.setTimeout(() => finish(true), 900);
      return;
    }
    const dir = secret > n ? "higher" : "lower";
    const nextHistory = [...history, { n, dir }];
    setHistory(nextHistory);
    if (dir === "higher") setLo(n + 1); else setHi(n - 1);
    setValue(Math.round(((dir === "higher" ? n + 1 : lo) + (dir === "higher" ? hi : n - 1)) / 2));
    const dist = Math.abs(secret - n);
    const heat = dist <= MAX * 0.05 ? "🔥 SO CLOSE!" : dist <= MAX * 0.15 ? "🌡️ Warm…" : dist <= MAX * 0.3 ? "❄️ Cold" : "🧊 Freezing!";
    setMsg({ ok: false, text: `${heat} The secret is ${dir === "higher" ? "HIGHER ⬆️" : "LOWER ⬇️"} than ${n}` });
    if (nextHistory.length >= GUESSES) {
      window.setTimeout(() => finish(false,
        `Out of guesses — the secret was ${secret}. Trick: always guess the MIDDLE of the remaining range!`), 1200);
    }
  };

  const pct = (n) => ((n - 1) / (MAX - 1)) * 100;

  return (
    <LevelFrame prompt="🎯 Find the secret number!"
      sub={`It's between 1 and ${MAX}. Guess, get a HIGHER/LOWER hint, guess smarter. ${GUESSES} guesses.`}>
      <div className="panel-cartoon p-4 sm:p-5">
        <div className="flex items-center justify-between font-extrabold text-indigo-950">
          <span>🎯 Guesses left: {"●".repeat(Math.max(0, left))}{"○".repeat(history.length)}</span>
          <span className="rounded-full bg-indigo-100 px-3 py-1 text-sm">Range: {lo} – {hi}</span>
        </div>

        {/* number line with guess markers */}
        <div className="relative mx-2 mb-1 mt-8 h-4 rounded-full border-2 border-indigo-950/20 bg-gradient-to-r from-sky-300 via-emerald-300 to-amber-300">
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

        <div className="mt-3 flex items-center justify-center gap-3">
          <button onClick={() => setValue((v) => Math.max(lo, v - 1))} aria-label="Minus one"
            className="btn-3d btn-blue h-12 w-12 text-2xl">−</button>
          <input type="number" inputMode="numeric" value={value} min={lo} max={hi}
            onChange={(e) => setValue(Number(e.target.value))}
            aria-label="Your guess"
            className="font-heading h-16 w-28 rounded-2xl border-4 border-indigo-950/20 bg-white text-center text-4xl font-black text-indigo-950" />
          <button onClick={() => setValue((v) => Math.min(hi, v + 1))} aria-label="Plus one"
            className="btn-3d btn-blue h-12 w-12 text-2xl">+</button>
        </div>
        <input type="range" min={lo} max={hi} value={Math.min(hi, Math.max(lo, value))}
          onChange={(e) => setValue(Number(e.target.value))}
          aria-label="Slide to your guess" className="mt-3 w-full accent-emerald-500" />

        <button onClick={guess} className="btn-3d btn-green mt-3 h-14 w-full text-2xl">
          🎯 GUESS {Math.min(hi, Math.max(lo, Math.round(value) || lo))}
        </button>

        <div className="mt-3 min-h-8 text-center" aria-live="polite">
          {msg && (
            <p className={cn("animate-pop-in text-lg font-black", msg.ok ? "text-emerald-600" : "text-indigo-950")}>
              {msg.text}
            </p>
          )}
          {!msg && <p className="font-bold text-indigo-900/60">💡 Smart move: guess the middle first!</p>}
        </div>
      </div>
    </LevelFrame>
  );
}
