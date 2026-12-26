import { useMemo, useRef, useState } from "react";
import { LevelFrame, TimerBar, useCountdown, inMountGrace, useShiftOnResume } from "./shared";
import { EMOJI_PAIRS } from "@/lib/gameData";
import { cn } from "@/lib/utils";
import { useLang } from "@/lib/i18n";
import { t3 } from "@/lib/i18n3";

const ROUNDS = [
  { size: 5, ms: 2200 },
  { size: 6, ms: 2400 },
  { size: 7, ms: 2600 },
  { size: 8, ms: 2800 },
];

export default function Level7OddEmoji({ rng, onDone, boost, map = 1, paused = false }) {
  const lang = useLang();
  const ROUNDS2 = ROUNDS.map((r)=>({size: Math.min(9, r.size + Math.floor((map-1)/3)), ms: Math.max(1800, r.ms - (map-1)*140)})); // 1800ms floor: 9x9 scan must be skill, not a guess
  const startRef = useRef(performance.now());
  const doneRef = useRef(false);
  const [round, setRound] = useState(0);
  useShiftOnResume(paused, startRef);

  const boards = useMemo(
    () =>
      ROUNDS2.map((r) => {
        const pair = EMOJI_PAIRS[Math.floor(rng() * EMOJI_PAIRS.length)];
        const total = r.size * r.size;
        const oddIndex = Math.floor(rng() * total);
        return { ...r, base: pair[0], odd: pair[1], oddIndex, total };
      }),
    [],
  );

  const finish = (pass, why = "") => {
    if (doneRef.current) return;
    doneRef.current = true;
    onDone(pass, performance.now() - startRef.current, why);
  };

  const board = boards[round];
  const timer = useCountdown(
    board.ms,
    () => finish(false, t3(lang, "l7FailTime").replace("{x}", round + 1).replace("{y}", boards.length)),
    !paused,
    round,
    boost,
  );

  const tap = (index) => {
    if (paused || doneRef.current || inMountGrace(startRef)) return;
    if (index !== board.oddIndex) {
      return finish(
        false,
        t3(lang, "l7FailWrong").replace("{x}", round + 1).replaceAll("{n}", board.size),
      );
    }
    if (round === boards.length - 1) return finish(true);
    setRound((r) => r + 1);
  };

  return (
    <LevelFrame prompt={t3(lang, "findImposter")} sub={t3(lang, "l7Sub").replace("{x}", round + 1).replace("{y}", boards.length)}>
      <TimerBar timer={timer} className="mb-3" />
      <div
        className="mx-auto grid gap-1.5"
        style={{ gridTemplateColumns: `repeat(${board.size}, minmax(0, 1fr))`, width: "min(100%, 340px, 50dvh)" }}
      >
        {Array.from({ length: board.total }).map((_, i) => (
          <button
            key={`${round}-${i}`}
            data-kbd
            {...(i < 9 ? { "aria-keyshortcuts": String(i + 1) } : {})}
            aria-label={`${i === board.oddIndex ? board.odd : board.base} ${i + 1}`}
            onClick={() => tap(i)}
            className={cn(
              "flex aspect-square items-center justify-center rounded-lg border border-white/10 bg-white/[0.04]",
              "text-[clamp(1.1rem,4.5dvh,1.9rem)] leading-none transition-transform active:scale-90",
            )}
          >
            {i === board.oddIndex ? board.odd : board.base}
          </button>
        ))}
      </div>
    </LevelFrame>
  );
}