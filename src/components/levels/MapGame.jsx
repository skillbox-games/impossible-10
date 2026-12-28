import { useMemo, useRef, useState } from "react";
import { LevelFrame, TimerBar, inMountGrace, useCountdown, useTimers } from "./shared";
import { useLang } from "@/lib/i18n";
import { difficultyFor, bossDifficulty, mapGameDef } from "@/lib/mapGames";
import { playTone } from "@/lib/sound";

// v56: one engine for the 90 unique map tasks (maps 2-10). Every slot
// has its own rule/variant/theme (lib/mapGames.js); this file only
// implements the 9 interaction kinds + per-map boss combos. Prompt
// text always matches the actual rule, counts and timer shown.
const shuffle = (rng, arr) => {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rng() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
  return a;
};
const pick = (rng, arr) => arr[Math.floor(rng() * arr.length)];
function useFinish(onDone) {
  const startRef = useRef(performance.now());
  const doneRef = useRef(false);
  const finish = (pass, why = "") => {
    if (doneRef.current) return;
    doneRef.current = true;
    onDone(pass, performance.now() - startRef.current, pass ? "" : why);
  };
  return { startRef, finish };
}
const btn = "grid min-h-14 place-items-center rounded-2xl border-2 border-white/40 bg-black/35 px-2 py-2 text-2xl font-black text-white active:scale-95 disabled:opacity-40";
const how = (def, lang) => (lang === "he" ? def.howHe : def.howEn);
const failWhy = (lang) => (lang === "he" ? "טעות אחת והמלכודת נסגרה!" : "One mistake and the trap snapped shut!");
const timeWhy = (lang) => (lang === "he" ? "נגמר הזמן!" : "Time's up!");

function ChoiceGame({ def, rng, onDone, boost, diff }) {
  const lang = useLang();
  const { startRef, finish } = useFinish(onDone);
  const rounds = useMemo(() => Array.from({ length: diff.rounds }, () => {
    const v = def.variant;
    let opts;
    if (v === "biggest" || v === "smallest") {
      const nums = shuffle(rng, Array.from({ length: 40 }, (_, i) => i + 3)).slice(0, 6);
      const ans = v === "biggest" ? Math.max(...nums) : Math.min(...nums);
      opts = nums.map((n) => ({ label: String(n), ok: n === ans }));
    } else if (v === "even" || v === "odd" || v === "multiple3") {
      const test = v === "even" ? (n) => n % 2 === 0 : v === "odd" ? (n) => n % 2 === 1 : (n) => n % 3 === 0;
      const good = pick(rng, Array.from({ length: 60 }, (_, i) => i + 2).filter(test));
      const bad = shuffle(rng, Array.from({ length: 60 }, (_, i) => i + 2).filter((n) => !test(n))).slice(0, 5);
      opts = shuffle(rng, [good, ...bad]).map((n) => ({ label: String(n), ok: n === good }));
    } else if (v === "vowel" || v === "firstAlpha" || v === "lastAlpha") {
      const letters = shuffle(rng, "ABCDEFGHIJKLMNOPQRSTUVWXYZ".split("")).slice(0, 6);
      const ans = v === "vowel"
        ? pick(rng, ["A", "E", "I", "O", "U"])
        : v === "firstAlpha" ? [...letters].sort()[0] : [...letters].sort().at(-1);
      const pool = v === "vowel"
        ? shuffle(rng, [ans, ...shuffle(rng, "BCDFGHJKLMNPQRSTVWXYZ".split("")).slice(0, 5)])
        : letters;
      opts = pool.map((c) => ({ label: c, ok: c === ans }));
    } else { // mostSides
      const shapes = shuffle(rng, [
        { label: "△", sides: 3 }, { label: "□", sides: 4 }, { label: "⬠", sides: 5 },
        { label: "⬡", sides: 6 }, { label: "⬢", sides: 6 }, { label: "○", sides: 0 },
      ]).slice(0, 4);
      const max = Math.max(...shapes.map((s) => s.sides));
      // ensure a unique winner
      const winners = shapes.filter((s) => s.sides === max);
      if (winners.length > 1) shapes[shapes.indexOf(winners[1])] = { label: "◇", sides: 4 };
      opts = shapes.map((s) => ({ label: s.label, ok: s.sides === max && s === winners[0] }));
    }
    return opts;
  }), []);
  const [round, setRound] = useState(0);
  const total = diff.rounds * diff.perRoundMs;
  const timer = useCountdown(total, () => finish(false, timeWhy(lang)), true, 0, boost);
  const tap = (ok) => {
    if (inMountGrace(startRef)) return;
    if (!ok) return finish(false, failWhy(lang));
    playTone("good");
    if (round + 1 >= rounds.length) finish(true); else setRound(round + 1);
  };
  return (
    <LevelFrame prompt={`${def.icon} ${how(def, lang)}`} sub={`${round + 1} / ${rounds.length}`}>
      <TimerBar timer={timer} />
      <div className="mx-auto mt-4 grid w-full max-w-sm grid-cols-3 gap-2.5" dir="ltr">
        {rounds[round].map((o, i) => (
          <button key={i} data-kbd className={btn} onClick={() => tap(o.ok)}>{o.label}</button>
        ))}
      </div>
    </LevelFrame>
  );
}

function OrderGame({ def, rng, onDone, boost, diff }) {
  const lang = useLang();
  const { startRef, finish } = useFinish(onDone);
  const items = useMemo(() => {
    const v = def.variant;
    const n = Math.min(9, 5 + Math.floor(diff.d / 4));
    let list;
    if (v === "asc" || v === "desc") list = shuffle(rng, Array.from({ length: 50 }, (_, i) => i + 2)).slice(0, n).map((x) => ({ label: String(x), key: x }));
    else if (v === "oddAsc") list = shuffle(rng, Array.from({ length: 25 }, (_, i) => i * 2 + 1)).slice(0, n).map((x) => ({ label: String(x), key: x }));
    else if (v === "evenDesc") list = shuffle(rng, Array.from({ length: 25 }, (_, i) => i * 2 + 2)).slice(0, n).map((x) => ({ label: String(x), key: -x }));
    else if (v === "lettersAsc" || v === "lettersDesc") list = shuffle(rng, "ABCDEFGHIJKLMNOPQRSTUVWXYZ".split("")).slice(0, n).map((c) => ({ label: c, key: v === "lettersAsc" ? c.charCodeAt(0) : -c.charCodeAt(0) }));
    else if (v === "sidesAsc" || v === "sidesDesc") list = shuffle(rng, [
      { label: "△", sides: 3 }, { label: "□", sides: 4 }, { label: "⬠", sides: 5 },
      { label: "⬡", sides: 6 }, { label: "⬣", sides: 7 }, { label: "⬢", sides: 8 },
    ]).slice(0, Math.min(6, n)).map((s) => ({ label: s.label, key: v === "sidesAsc" ? s.sides : -s.sides }));
    else list = shuffle(rng, [10, 20, 30, 40, 50, 60, 70, 80, 90]).slice(0, n).map((x) => ({ label: String(x), key: x }));
    if (v === "desc") list = list.map((x) => ({ ...x, key: -x.key }));
    return shuffle(rng, list);
  }, []);
  const order = useMemo(() => [...items].sort((a, b) => a.key - b.key), [items]);
  const [pos, setPos] = useState(0);
  const [gone, setGone] = useState([]);
  const total = items.length * Math.max(1600, diff.perRoundMs);
  const timer = useCountdown(total, () => finish(false, timeWhy(lang)), true, 0, boost);
  const tap = (item) => {
    if (inMountGrace(startRef) || gone.includes(item.label)) return;
    if (item !== order[pos]) return finish(false, failWhy(lang));
    playTone("good");
    setGone([...gone, item.label]);
    if (pos + 1 >= order.length) finish(true); else setPos(pos + 1);
  };
  return (
    <LevelFrame prompt={`${def.icon} ${how(def, lang)}`} sub={`${pos} / ${order.length}`}>
      <TimerBar timer={timer} />
      <div className="mx-auto mt-4 grid w-full max-w-sm grid-cols-3 gap-2.5" dir="ltr">
        {items.map((it, i) => (
          <button key={i} data-kbd className={btn} disabled={gone.includes(it.label)} onClick={() => tap(it)}>
            {gone.includes(it.label) ? "✓" : it.label}
          </button>
        ))}
      </div>
    </LevelFrame>
  );
}

function MemoryGame({ def, rng, onDone, boost, diff }) {
  const lang = useLang();
  const { startRef, finish } = useFinish(onDone);
  const timers = useTimers();
  const glyphs = def.theme.glyphs;
  const data = useMemo(() => {
    if (def.variant === "missing" || def.variant === "missingNumber") {
      const pool = def.variant === "missingNumber" ? ["1","2","3","4","5","6","7","8","9"] : glyphs;
      const set = shuffle(rng, pool).slice(0, 5);
      const missing = pick(rng, set);
      return { set, missing, options: shuffle(rng, set) };
    }
    if (def.variant === "position" || def.variant === "positionBad") {
      return { cell: Math.floor(rng() * 9) };
    }
    const pool = def.variant.includes("Numbers") ? ["1","2","3","4","5","6","7","8","9"]
      : def.variant === "repeatShapes" ? ["△","□","○","◇","★","♥"] : glyphs;
    const seq = Array.from({ length: diff.seqLen }, () => pick(rng, pool));
    return { seq, pool, want: def.variant.startsWith("reverse") ? [...seq].reverse() : seq };
  }, []);
  const [phase, setPhase] = useState("watch");
  const [lit, setLit] = useState(-1);
  const [pos, setPos] = useState(0);
  useMemo(() => {
    if (def.variant === "missing" || def.variant === "missingNumber") {
      timers.later(2800, () => setPhase("answer"));
    } else if (def.variant === "position" || def.variant === "positionBad") {
      timers.later(1600, () => setPhase("answer"));
    } else {
      data.seq.forEach((_, i) => {
        timers.later(500 + i * 750, () => setLit(i));
        timers.later(500 + i * 750 + 550, () => setLit(-1));
      });
      timers.later(500 + data.seq.length * 750 + 200, () => setPhase("answer"));
    }
  }, []);
  const timer = useCountdown(20000, () => finish(false, timeWhy(lang)), phase === "answer", 0, boost);
  const tapGlyph = (g) => {
    if (phase !== "answer" || inMountGrace(startRef)) return;
    if (def.variant === "missing" || def.variant === "missingNumber") return finish(g === data.missing, failWhy(lang));
    if (g !== data.want[pos]) return finish(false, failWhy(lang));
    playTone("good");
    if (pos + 1 >= data.want.length) finish(true); else setPos(pos + 1);
  };
  return (
    <LevelFrame prompt={`${def.icon} ${how(def, lang)}`} sub={phase === "watch" ? "👀" : `${pos} / ${data.want?.length || 1}`}>
      <TimerBar timer={timer} />
      {def.variant === "position" || def.variant === "positionBad" ? (
        <div className="mx-auto mt-4 grid w-full max-w-xs grid-cols-3 gap-2.5" dir="ltr">
          {Array.from({ length: 9 }, (_, i) => (
            <button key={i} data-kbd className={btn} onClick={() => phase === "answer" && finish(i === data.cell, failWhy(lang))}>
              {phase === "watch" && i === data.cell ? (def.variant === "positionBad" ? def.theme.bad : def.theme.target) : "·"}
            </button>
          ))}
        </div>
      ) : (def.variant === "missing" || def.variant === "missingNumber") && phase === "watch" ? (
        <div className="mt-6 flex justify-center gap-3 text-5xl" dir="ltr">{data.set.map((g, i) => <span key={i}>{g}</span>)}</div>
      ) : def.variant === "missing" || def.variant === "missingNumber" ? (
        <div className="mx-auto mt-4 grid w-full max-w-sm grid-cols-3 gap-2.5" dir="ltr">
          {data.options.map((g, i) => <button key={i} data-kbd className={btn} onClick={() => tapGlyph(g)}>{g}</button>)}
        </div>
      ) : (
        <>
          <div className="mt-4 flex h-20 items-center justify-center text-6xl" dir="ltr" aria-hidden="true">
            {phase === "watch" ? (lit >= 0 ? data.seq[lit] : "👀") : "🎯"}
          </div>
          {phase === "answer" && (
            <div className="mx-auto grid w-full max-w-sm grid-cols-3 gap-2.5" dir="ltr">
              {(data.pool || glyphs).map((g, i) => <button key={i} data-kbd className={btn} onClick={() => tapGlyph(g)}>{g}</button>)}
            </div>
          )}
        </>
      )}
    </LevelFrame>
  );
}

function CountGame({ def, rng, onDone, boost, diff }) {
  const lang = useLang();
  const { startRef, finish } = useFinish(onDone);
  const timers = useTimers();
  const ROUNDS = 3;
  const rounds = useMemo(() => Array.from({ length: ROUNDS }, () => {
    const others = def.theme.glyphs.filter((g) => g !== def.theme.target);
    const cells = shuffle(rng, Array.from({ length: 16 }, () =>
      rng() < 0.35 ? def.theme.target : rng() < 0.25 ? def.theme.bad : pick(rng, others)));
    const n = (g) => cells.filter((c) => c === g).length;
    const rows = (g) => [0,1,2,3].filter((r) => cells.slice(r*4, r*4+4).includes(g)).length;
    const freq = {};
    cells.forEach((c) => { freq[c] = (freq[c] || 0) + 1; });
    const count = def.variant === "target" ? n(def.theme.target)
      : def.variant === "bad" ? n(def.theme.bad)
      : def.variant === "distinct" ? Object.keys(freq).length
      : def.variant === "sum" ? n(def.theme.target) + n(def.theme.bad)
      : def.variant === "notTarget" ? 16 - n(def.theme.target)
      : def.variant === "targetRows" ? rows(def.theme.target)
      : def.variant === "badRows" ? rows(def.theme.bad)
      : def.variant === "appearsOnce" ? Object.values(freq).filter((x) => x === 1).length
      : 16;
    const opts = shuffle(rng, [...new Set([count, count + 1, Math.max(0, count - 1), count + 2])]);
    return { count, cells, opts };
  }), []);
  const [round, setRound] = useState(0);
  const [phase, setPhase] = useState("flash");
  const flashMs = Math.max(1400, 2600 - diff.d * 50);
  useMemo(() => { timers.later(flashMs, () => setPhase("answer")); }, [round]);
  const timer = useCountdown(ROUNDS * 9000, () => finish(false, timeWhy(lang)), true, 0, boost);
  const tap = (n) => {
    if (phase !== "answer" || inMountGrace(startRef)) return;
    if (n !== rounds[round].count) return finish(false, failWhy(lang));
    playTone("good");
    if (round + 1 >= ROUNDS) finish(true);
    else { setRound(round + 1); setPhase("flash"); }
  };
  return (
    <LevelFrame prompt={`${def.icon} ${how(def, lang)}`} sub={`${round + 1} / ${ROUNDS}`}>
      <TimerBar timer={timer} />
      {phase === "flash" ? (
        <div className="mx-auto mt-4 grid w-full max-w-sm grid-cols-4 gap-1 text-center text-3xl" dir="ltr">
          {rounds[round].cells.map((g, i) => <span key={i}>{g}</span>)}
        </div>
      ) : (
        <div className="mx-auto mt-6 grid w-full max-w-sm grid-cols-4 gap-2.5" dir="ltr">
          {rounds[round].opts.map((n) => <button key={n} data-kbd className={btn} onClick={() => tap(n)}>{n}</button>)}
        </div>
      )}
    </LevelFrame>
  );
}

function ReflexGame({ def, rng, onDone, boost, diff }) {
  const lang = useLang();
  const { startRef, finish } = useFinish(onDone);
  const v = def.variant;
  const rounds = useMemo(() => Array.from({ length: diff.rounds }, (_, r) => {
    const corners = [0, 2, 6, 8];
    const targetCell = v === "cornerTarget" ? pick(rng, corners)
      : v === "centerOrCorner" ? pick(rng, [4, ...corners])
      : Math.floor(rng() * 9);
    const targetCells = v === "twoTargets"
      ? shuffle(rng, Array.from({ length: 9 }, (_, i) => i)).slice(0, 2) : [targetCell];
    const rest = Array.from({ length: 9 }, (_, i) => i).filter((i) => !targetCells.includes(i));
    const badCells = (v === "noBadDeath" || v === "badOnly" || v === "themeDecoys") ? []
      : shuffle(rng, rest).slice(0, Math.min(4, 1 + Math.floor(diff.d / 5)));
    const decoyCells = v === "themeDecoys" ? rest : [];
    const glyph = v === "changingTarget" ? def.theme.glyphs[r % def.theme.glyphs.length]
      : v === "reverseTap" || v === "badOnly" ? def.theme.bad : def.theme.target;
    const avoidGlyph = v === "reverseTap" ? def.theme.target : def.theme.bad;
    return { targetCells, badCells, decoyCells, glyph, avoidGlyph };
  }), []);
  const [round, setRound] = useState(0);
  const [hit, setHit] = useState([]);
  const total = diff.rounds * Math.max(1300, diff.perRoundMs - 400);
  const timer = useCountdown(total, () => finish(false, timeWhy(lang)), true, 0, boost);
  const cur = rounds[round];
  const tap = (i) => {
    if (inMountGrace(startRef)) return;
    if (cur.badCells.includes(i)) return finish(false, failWhy(lang));
    if (cur.decoyCells.includes(i)) return finish(false, failWhy(lang));
    if (!cur.targetCells.includes(i)) {
      if (v === "noBadDeath") return finish(false, failWhy(lang));
      return;
    }
    if (hit.includes(i)) return;
    playTone("good");
    const nh = [...hit, i];
    if (nh.length >= cur.targetCells.length) {
      setHit([]);
      if (round + 1 >= rounds.length) finish(true); else setRound(round + 1);
    } else setHit(nh);
  };
  return (
    <LevelFrame prompt={`${def.icon} ${how(def, lang)}${v === "changingTarget" ? ` ${cur.glyph}` : ""}`} sub={`${round + 1} / ${rounds.length}`}>
      <TimerBar timer={timer} />
      <div className="mx-auto mt-4 grid w-full max-w-xs grid-cols-3 gap-2.5" dir="ltr">
        {Array.from({ length: 9 }, (_, i) => (
          <button key={i} data-kbd className={`${btn} min-h-20 text-4xl`} onClick={() => tap(i)}>
            {hit.includes(i) ? "✓"
              : cur.targetCells.includes(i) ? cur.glyph
              : cur.badCells.includes(i) ? cur.avoidGlyph
              : cur.decoyCells.includes(i) ? pickGlyph(def, i)
              : "·"}
          </button>
        ))}
      </div>
    </LevelFrame>
  );
}
const pickGlyph = (def, i) => def.theme.glyphs.filter((g) => g !== def.theme.target)[i % 5];

function PatternGame({ def, rng, onDone, boost, diff }) {
  const lang = useLang();
  const { startRef, finish } = useFinish(onDone);
  const rounds = useMemo(() => Array.from({ length: Math.min(8, diff.rounds) }, () => {
    const v = def.variant;
    if (v === "plusStep" || v === "double") {
      const start = 2 + Math.floor(rng() * 8);
      const step = 2 + Math.floor(rng() * 6);
      const seq = v === "double"
        ? [start, start * 2, start * 4, start * 8]
        : [start, start + step, start + step * 2, start + step * 3];
      const ans = v === "double" ? start * 16 : start + step * 4;
      const opts = shuffle(rng, [ans, ans + step, ans - step, ans + 1].filter((n, i, a) => a.indexOf(n) === i));
      return { seq: seq.map(String), opts: opts.map(String), ans: String(ans) };
    }
    if (v === "minusStep") {
      const start = 40 + Math.floor(rng() * 30);
      const step = 3 + Math.floor(rng() * 6);
      const seq = [start, start - step, start - step * 2, start - step * 3];
      const ans = start - step * 4;
      return { seq: seq.map(String), opts: shuffle(rng, [ans, ans + step, ans - step, ans + 1].map(String)), ans: String(ans) };
    }
    if (v === "dotsGrow") {
      const start = 1 + Math.floor(rng() * 3);
      const seq = [0,1,2,3].map((i) => "●".repeat(start + i));
      const ans = "●".repeat(start + 4);
      return { seq, opts: shuffle(rng, [ans, "●".repeat(start + 3), "●".repeat(start + 5), "●".repeat(start + 6)]), ans };
    }
    if (v === "sidesGrow") {
      const shapes = ["△","□","⬠","⬡","⬣","⬢"];
      const start = Math.floor(rng() * 2);
      const seq = shapes.slice(start, start + 4);
      const ans = shapes[start + 4];
      return { seq, opts: shuffle(rng, [ans, shapes[start + 3], shapes[start + 5] || "○", "◇"]), ans };
    }
    if (v === "lettersSkip") {
      const start = Math.floor(rng() * 12);
      const skip = 2 + Math.floor(rng() * 3);
      const seq = [0, 1, 2, 3].map((i) => String.fromCharCode(65 + start + i * skip));
      const ans = String.fromCharCode(65 + start + 4 * skip);
      const opts = shuffle(rng, [ans, String.fromCharCode(ans.charCodeAt(0) + 1), String.fromCharCode(ans.charCodeAt(0) - 1), String.fromCharCode(ans.charCodeAt(0) + skip)]);
      return { seq, opts, ans };
    }
    const [a, b, c] = shuffle(rng, def.theme.glyphs).slice(0, 3);
    const unit = v === "abab" ? [a, b] : v === "aabb" ? [a, a, b, b] : [a, b, c];
    const seq = Array.from({ length: 6 }, (_, i) => unit[i % unit.length]);
    const ans = unit[6 % unit.length];
    return { seq, opts: shuffle(rng, [a, b, c]), ans };
  }), []);
  const [round, setRound] = useState(0);
  const total = rounds.length * diff.perRoundMs;
  const timer = useCountdown(total, () => finish(false, timeWhy(lang)), true, 0, boost);
  const tap = (o) => {
    if (inMountGrace(startRef)) return;
    if (o !== rounds[round].ans) return finish(false, failWhy(lang));
    playTone("good");
    if (round + 1 >= rounds.length) finish(true); else setRound(round + 1);
  };
  return (
    <LevelFrame prompt={`${def.icon} ${how(def, lang)}`} sub={`${round + 1} / ${rounds.length}`}>
      <TimerBar timer={timer} />
      <div className="mt-5 flex flex-wrap items-center justify-center gap-2 text-4xl font-black text-white" dir="ltr">
        {rounds[round].seq.map((s, i) => <span key={i}>{s}</span>)}
        <span className="text-amber-300">?</span>
      </div>
      <div className="mx-auto mt-5 grid w-full max-w-sm grid-cols-3 gap-2.5" dir="ltr">
        {rounds[round].opts.map((o, i) => <button key={i} data-kbd className={btn} onClick={() => tap(o)}>{o}</button>)}
      </div>
    </LevelFrame>
  );
}

function SortGame({ def, rng, onDone, boost, diff }) {
  const lang = useLang();
  const { startRef, finish } = useFinish(onDone);
  const items = useMemo(() => {
    const n = Math.min(8, 5 + Math.floor(diff.d / 4));
    const vals = shuffle(rng, Array.from({ length: n }, (_, i) => i + 1));
    return vals.map((v) => ({ v, glyph: def.theme.target }));
  }, []);
  const desc = def.variant.endsWith("Desc"); // sizeDesc/barDesc/dotsDesc/tempDesc
  const order = useMemo(() => [...items].sort((a, b) => (desc ? b.v - a.v : a.v - b.v)), [items, desc]);
  const [pos, setPos] = useState(0);
  const [gone, setGone] = useState([]);
  const total = items.length * Math.max(1700, diff.perRoundMs);
  const timer = useCountdown(total, () => finish(false, timeWhy(lang)), true, 0, boost);
  const tap = (item) => {
    if (inMountGrace(startRef) || gone.includes(item.v)) return;
    if (item !== order[pos]) return finish(false, failWhy(lang));
    playTone("good");
    setGone([...gone, item.v]);
    if (pos + 1 >= order.length) finish(true); else setPos(pos + 1);
  };
  const render = (item) => {
    if (def.variant === "priceAsc") return <span>{item.v * 7} ₪</span>;
    if (def.variant === "tempDesc") return <span>{item.v * 9}°</span>;
    if (def.variant === "weightAsc") return <span>{item.v * 3} kg</span>;
    if (def.variant.startsWith("bar")) {
      return <span className="block h-4 rounded bg-amber-300" style={{ width: `${item.v * 11}%` }} />;
    }
    if (def.variant.startsWith("dots")) return <span className="text-lg leading-none">{"●".repeat(item.v)}</span>;
    return <span style={{ fontSize: `${14 + item.v * 5}px`, lineHeight: 1 }}>{item.glyph}</span>;
  };
  return (
    <LevelFrame prompt={`${def.icon} ${how(def, lang)}`} sub={`${pos} / ${order.length}`}>
      <TimerBar timer={timer} />
      <div className="mx-auto mt-4 grid w-full max-w-sm grid-cols-2 gap-2.5" dir="ltr">
        {items.map((it) => (
          <button key={it.v} data-kbd className={btn} disabled={gone.includes(it.v)} onClick={() => tap(it)}>
            {gone.includes(it.v) ? "✓" : render(it)}
          </button>
        ))}
      </div>
    </LevelFrame>
  );
}

function PairsGame({ def, rng, onDone, boost, diff }) {
  const lang = useLang();
  const { startRef, finish } = useFinish(onDone);
  const timers = useTimers();
  const v = def.variant;
  const groupSize = v === "triplets" ? 3 : 2;
  const groups = v === "onePair" ? 1 : diff.pairs;
  const deck = useMemo(() => {
    if (v === "onePair") {
      const pair = pick(rng, def.theme.glyphs);
      const singles = shuffle(rng, def.theme.glyphs.filter((g) => g !== pair)).slice(0, 6);
      return shuffle(rng, [{ id: 0, g: pair }, { id: 0, g: pair },
        ...singles.map((g, i) => ({ id: 10 + i, g }))]);
    }
    if (v === "partners") {
      const partnerPairs = [["🌙","⭐"],["🔥","💧"],["👑","💎"],["🚀","🪐"],["🐸","🌿"],["🦑","🌊"]];
      return shuffle(rng, partnerPairs.slice(0, groups).flatMap(([a,b], id) => [{ id, g: a }, { id, g: b }]));
    }
    if (v === "matchCount") {
      return shuffle(rng, Array.from({ length: groups }, (_, id) => id)
        .flatMap((id) => [{ id, g: "●".repeat(id + 1) }, { id, g: "●".repeat(id + 1) }]));
    }
    if (v === "matchSize") {
      return shuffle(rng, Array.from({ length: groups }, (_, id) => id)
        .flatMap((id) => [{ id, g: def.theme.target, size: 18 + id * 7 }, { id, g: def.theme.target, size: 18 + id * 7 }]));
    }
    return shuffle(rng, def.theme.glyphs.slice(0, groups)
      .flatMap((g, id) => Array.from({ length: groupSize }, () => ({ id, g }))));
  }, []);
  const [open, setOpen] = useState([]);
  const [matched, setMatched] = useState([]);
  const [preview, setPreview] = useState(v === "preview");
  const lockRef = useRef(false);
  useMemo(() => { if (v === "preview") timers.later(2600, () => setPreview(false)); }, []);
  const total = v === "speedPairs" ? 17000 : groups >= 6 ? 26000 : 30000;
  const timer = useCountdown(total, () => finish(false, timeWhy(lang)), !preview, 0, boost);
  const tap = (idx) => {
    if (preview || inMountGrace(startRef) || lockRef.current || open.includes(idx) || matched.includes(deck[idx].id)) return;
    const next = [...open, idx];
    setOpen(next);
    if (next.length < groupSize) return;
    const ids = next.map((i) => deck[i].id);
    if (ids.every((id) => id === ids[0])) {
      playTone("good");
      const nm = [...matched, ids[0]];
      setMatched(nm); setOpen([]);
      if (nm.length >= groups) finish(true);
    } else if (v === "deathWrong" || v === "onePair") {
      finish(false, failWhy(lang));
    } else {
      lockRef.current = true;
      timers.later(650, () => { setOpen([]); lockRef.current = false; });
    }
  };
  return (
    <LevelFrame prompt={`${def.icon} ${how(def, lang)}`} sub={`${matched.length} / ${groups}`}>
      <TimerBar timer={timer} />
      <div className="mx-auto mt-4 grid w-full max-w-sm grid-cols-4 gap-2.5" dir="ltr">
        {deck.map((card, idx) => {
          const shown = preview || open.includes(idx) || matched.includes(card.id);
          return (
            <button key={idx} data-kbd className={`${btn} min-h-16 text-3xl`} onClick={() => tap(idx)}>
              {shown ? <span style={card.size ? { fontSize: card.size } : undefined}>{card.g}</span> : "🂠"}
            </button>
          );
        })}
      </div>
    </LevelFrame>
  );
}

function TimingGame({ def, onDone, diff }) {
  const lang = useLang();
  const { finish } = useFinish(onDone);
  const timers = useTimers();
  const v = def.variant;
  const targets = v === "doubleStop" ? [diff.timingTargetMs, diff.timingTargetMs + 1800]
    : v === "fastStop" ? [Math.max(1800, diff.timingTargetMs - 2500)]
    : v === "slowStop" ? [diff.timingTargetMs + 3500]
    : [diff.timingTargetMs];
  const [stage, setStage] = useState(0);
  const [phase, setPhase] = useState("idle");
  const [visible, setVisible] = useState(true);
  const [needle, setNeedle] = useState(0);
  const startRef = useRef(0);
  const timerRef = useRef(null);
  const target = targets[stage];
  const tol = diff.timingTolMs;
  const begin = () => {
    setPhase("running"); setVisible(true);
    startRef.current = performance.now();
    if (v === "needleZone") {
      const tick = () => {
        const el = performance.now() - startRef.current;
        setNeedle((el % 2400) / 2400);
        if (el < 20000) requestAnimationFrame(tick);
      };
      requestAnimationFrame(tick);
      timers.later(20000, () => finish(false, timeWhy(lang)));
      return;
    }
    const paint = () => {
      const el = performance.now() - startRef.current;
      if (timerRef.current) {
        const shown = v === "countdownZero" || v === "reverseCount"
          ? Math.max(0, target - el) : Math.min(el, 1500);
        timerRef.current.textContent = (shown / 1000).toFixed(2);
      }
      if (el < target + 500) requestAnimationFrame(paint);
    };
    requestAnimationFrame(paint);
    if (v !== "countdownZero" && v !== "reverseCount") {
      if (v === "blinkStop") {
        [600, 1200, 1800, 2400].forEach((ms, i) => timers.later(ms, () => setVisible(i % 2 === 1)));
        timers.later(3000, () => setVisible(false));
      } else timers.later(1500, () => setVisible(false));
    }
    timers.later(target + 2000, () => finish(false, timeWhy(lang)));
  };
  const judge = () => {
    if (v === "needleZone") {
      const ok = needle >= 0.42 && needle <= 0.58;
      return finish(ok, failWhy(lang));
    }
    const el = performance.now() - startRef.current;
    const ok = Math.abs(el - target) <= tol;
    if (ok && stage + 1 < targets.length) {
      setStage(stage + 1); setPhase("idle"); setVisible(true);
      return;
    }
    finish(ok, lang === "he"
      ? `עצרת ב־${(el / 1000).toFixed(2)} שניות, היעד ${(target / 1000).toFixed(2)}`
      : `You stopped at ${(el / 1000).toFixed(2)}s, target was ${(target / 1000).toFixed(2)}s`);
  };
  const press = () => { if (phase === "idle") begin(); else if (v !== "holdRelease") judge(); };
  const release = () => { if (v === "holdRelease" && phase === "running") judge(); };
  return (
    <LevelFrame
      prompt={`${def.icon} ${how(def, lang)}`}
      sub={v === "needleZone"
        ? (lang === "he" ? "לחץ כשהמחט בירוק" : "Tap when the needle is in the green")
        : lang === "he" ? `יעד: ${(target / 1000).toFixed(2)} שניות (±${(tol / 1000).toFixed(2)})${targets.length > 1 ? ` · ${stage + 1}/${targets.length}` : ""}`
        : `Target: ${(target / 1000).toFixed(2)}s (±${(tol / 1000).toFixed(2)})${targets.length > 1 ? ` · ${stage + 1}/${targets.length}` : ""}`}>
      <div className="flex flex-col items-center justify-center gap-5">
        {v === "needleZone" && phase === "running" ? (
          <div className="relative h-8 w-full max-w-sm overflow-hidden rounded-full border-2 border-white/40 bg-black/40" dir="ltr">
            <div className="absolute inset-y-0 bg-emerald-500/70" style={{ left: "42%", width: "16%" }} />
            <div className="absolute inset-y-0 w-1.5 bg-white" style={{ left: `${needle * 100}%` }} />
          </div>
        ) : (
          <p className="font-mono text-6xl font-black text-white" dir="ltr">
            {phase === "idle" ? (target / 1000).toFixed(2) : visible ? <span ref={timerRef}>0.00</span> : "? ? ?"}
          </p>
        )}
        <button data-kbd-primary onPointerDown={press} onPointerUp={release}
          className="grid h-40 w-40 touch-none select-none place-items-center rounded-full border-4 border-rose-300 bg-rose-600/30 text-2xl font-black text-white active:scale-95">
          {phase === "idle" ? (lang === "he" ? "התחל" : "START")
            : v === "holdRelease" ? (lang === "he" ? "שחרר!" : "RELEASE!")
            : (lang === "he" ? "עצור!" : "STOP!")}
        </button>
      </div>
    </LevelFrame>
  );
}

const KIND_COMPONENTS = {
  choice: ChoiceGame, order: OrderGame, memory: MemoryGame, count: CountGame,
  reflex: ReflexGame, pattern: PatternGame, sort: SortGame, pairs: PairsGame, timing: TimingGame,
};

function BossGame({ def, rng, onDone, boost }) {
  const lang = useLang();
  const diff = bossDifficulty(def.map);
  const phaseKinds = def.map === 10
    ? ["reflex", "memory", "choice", "pattern", "order"]
    : ["reflex", "memory", "choice"];
  const [phase, setPhase] = useState(0);
  const startRef = useRef(performance.now());
  const doneRef = useRef(false);
  const phaseDef = useMemo(() => {
    // Boss phases use this map's own task definitions where possible.
    for (let l = 1; l <= 9; l++) {
      const d = mapGameDef(def.map, l);
      if (d.kind === phaseKinds[phase]) return d;
    }
    return { ...def, kind: phaseKinds[phase], variant: "tapTarget" };
  }, [def, phase]);
  const Comp = KIND_COMPONENTS[phaseKinds[phase]];
  const phaseDone = (pass, _ms, why) => {
    if (doneRef.current) return;
    if (!pass) { doneRef.current = true; onDone(false, performance.now() - startRef.current, why); return; }
    if (phase + 1 >= phaseKinds.length) {
      doneRef.current = true;
      onDone(true, performance.now() - startRef.current, "");
    } else setPhase(phase + 1);
  };
  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <p className="shrink-0 text-center text-sm font-black uppercase tracking-widest text-rose-300">
        💀 {lang === "he" ? "שלב בוס" : "BOSS PHASE"} {phase + 1} / {phaseKinds.length}
      </p>
      <Comp key={phase} def={phaseDef} rng={rng} onDone={phaseDone} boost={boost} diff={diff} />
    </div>
  );
}

export default function MapGame({ def, rng, onDone, boost = 0 }) {
  if (def.kind === "boss") return <BossGame def={def} rng={rng} onDone={onDone} boost={boost} />;
  const Comp = KIND_COMPONENTS[def.kind];
  return <Comp def={def} rng={rng} onDone={onDone} boost={boost} diff={difficultyFor(def.map, def.level)} />;
}
