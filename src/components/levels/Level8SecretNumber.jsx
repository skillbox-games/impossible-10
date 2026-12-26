import { useEffect, useMemo, useRef, useState } from "react";
import { LevelFrame, TimerBar, useCountdown, inMountGrace, usePausableTimers, useShiftOnResume } from "./shared";
import { makeSecretRounds, SECRET_ROUNDS } from "@/lib/secretNumber";
import { cn } from "@/lib/utils";
import { useLang } from "@/lib/i18n";
import { t3 } from "@/lib/i18n3";

// Secret Number — 3 rounds × 5 shuffled options, 2 clues per round.
// Neither clue alone identifies the secret; both together match exactly
// one option (see lib/secretNumber.js). One wrong tap = death, options
// reshuffle every round and input locks briefly after a correct pick, so
// mashing one spot cannot win. Failing never reveals the secret, and the
// paid hint only eliminates ONE decoy in ONE round — it never names the
// answer. (The old Higher/Lower level auto-filled the middle guess, so
// repeated GUESS presses always won, and its fail text printed the secret.)
export default function Level8SecretNumber({ rng, onDone, boost, hint, map = 1, paused = false }) {
  const lang = useLang();
  const TOTAL = Math.max(12000, 21000 - (map - 1) * 900); // map1: 21s … map10: 12.9s for 3 rounds
  const startRef = useRef(performance.now());
  const doneRef = useRef(false);
  const lockRef = useRef(false); // input lock during round transitions
  const rounds = useMemo(() => makeSecretRounds(rng, map), []);
  const [roundIdx, setRoundIdx] = useState(0);
  const roundIdxRef = useRef(0);
  const [picked, setPicked] = useState(null); // {value, ok} — the player's own tap only
  const [eliminated, setEliminated] = useState(null); // {round, value} paid-hint decoy
  const hintAppliedRef = useRef(false);
  const hintPendingRef = useRef(false);
  const round = rounds[roundIdx];
  const timers = usePausableTimers(paused);
  useShiftOnResume(paused, startRef);

  const finish = (pass, why = "") => {
    if (doneRef.current) return;
    doneRef.current = true;
    onDone(pass, performance.now() - startRef.current, why);
  };

  const timer = useCountdown(TOTAL, () => finish(false, t3(lang, "l8FailTime")), !paused, 0, boost);

  // Paid hint, once per level: cross out one tempting decoy (one that
  // matches exactly one clue) in the current round. Never the secret.
  const applyHint = (idx) => {
    const r = rounds[idx];
    const decoy = r.options.find((n) => n !== r.secret
      && r.clues.filter((c) => c.test(n)).length === 1)
      ?? r.options.find((n) => n !== r.secret);
    hintAppliedRef.current = true;
    hintPendingRef.current = false;
    setEliminated({ round: idx, value: decoy });
  };
  useEffect(() => {
    if (hint > 0 && !hintAppliedRef.current && !hintPendingRef.current) {
      if (lockRef.current) hintPendingRef.current = true; // bought mid-transition: next round
      else applyHint(roundIdxRef.current);
    }
  }, [hint]); // applyHint reads refs/rounds only, stable for the level

  const pick = (value) => {
    if (paused || doneRef.current || lockRef.current || inMountGrace(startRef)) return;
    if (eliminated?.round === roundIdx && eliminated.value === value) return;
    lockRef.current = true;
    const ok = value === round.secret;
    setPicked({ value, ok });
    if (!ok) {
      // Death. The fail text says a clue was broken — it does NOT name
      // or highlight the secret, so dying teaches nothing to copy.
      timers.later(700, () => finish(false, t3(lang, "l8FailWrong")));
      return;
    }
    timers.later(450, () => {
      if (doneRef.current) return;
      if (roundIdx + 1 >= SECRET_ROUNDS) return finish(true);
      const next = roundIdx + 1;
      roundIdxRef.current = next;
      setRoundIdx(next);
      setPicked(null);
      lockRef.current = false;
      if (hintPendingRef.current && !hintAppliedRef.current) applyHint(next);
    });
  };

  const clueText = (clue) => t3(lang, clue.key).replace("{n}", clue.value);

  return (
    <LevelFrame prompt={t3(lang, "l8Prompt")}
      sub={t3(lang, "l8Sub").replace("{x}", roundIdx + 1).replace("{y}", SECRET_ROUNDS)}>
      <TimerBar timer={timer} className="mb-2" />
      <div className="mb-2 flex justify-center gap-1.5" aria-label={`${roundIdx + 1}/${SECRET_ROUNDS}`}>
        {rounds.map((_, i) => (
          <span key={i} className={cn("h-2.5 w-8 rounded-full",
            i < roundIdx ? "bg-emerald-400" : i === roundIdx ? "bg-amber-300" : "bg-white/15")} />
        ))}
      </div>

      <div className="panel-cartoon p-3.5 sm:p-5">
        <ul className="space-y-1.5" aria-live="polite">
          {round.clues.map((clue, i) => (
            <li key={clue.key + clue.value}
              className="flex items-center gap-2.5 rounded-2xl border-2 border-indigo-950/10 bg-indigo-100/70 px-3.5 py-2 text-[clamp(1rem,3.4dvh,1.25rem)] font-black text-indigo-950">
              <span aria-hidden="true">{i === 0 ? "🔍" : "🧩"}</span>
              <span dir="auto">{clueText(clue)}</span>
            </li>
          ))}
        </ul>

        {eliminated?.round === roundIdx && (
          <p className="mt-2 text-center text-sm font-black uppercase tracking-wider text-amber-800">
            {t3(lang, "l8HintOut").replace("{n}", eliminated.value)}
          </p>
        )}

        <div className="mt-3 flex flex-wrap justify-center gap-2.5" dir="ltr">
          {round.options.map((value, i) => {
            const isOut = eliminated?.round === roundIdx && eliminated.value === value;
            const isPicked = picked?.value === value;
            return (
              <button key={value}
                data-kbd
                aria-keyshortcuts={String(i + 1)}
                aria-label={String(value)}
                disabled={isOut || picked !== null}
                onClick={() => pick(value)}
                className={cn(
                  "btn-3d font-heading h-[clamp(3.5rem,10dvh,4.5rem)] w-[30%] min-w-20 text-[clamp(1.5rem,5.5dvh,2.1rem)]",
                  isPicked && picked.ok ? "btn-green"
                    : isPicked ? "btn-pink"
                    : "btn-blue",
                  isOut && "line-through saturate-0", // disabled style already dims it
                )}>
                {isPicked ? (picked.ok ? "✓ " : "✕ ") : ""}{value}
              </button>
            );
          })}
        </div>
      </div>
    </LevelFrame>
  );
}
