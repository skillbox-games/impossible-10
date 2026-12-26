import { useMemo, useRef, useState } from "react";
import { LevelFrame, TimerBar, useCountdown } from "./shared";
import { EMOJI_PAIRS } from "@/lib/gameData";
import { shuffle } from "@/lib/gameLogic";
import { cn } from "@/lib/utils";

const ROUNDS = [
  { size: 4, ms: 3000 },
  { size: 5, ms: 3200 },
  { size: 6, ms: 3400 },
  { size: 7, ms: 3600 },
];

export default function Level7OddEmoji({ rng, onDone, boost, map = 1 }) {
  const ROUNDS2 = ROUNDS.map((r,i)=>({size: Math.min(9, r.size + Math.floor((map-1)/3)), ms: Math.max(1500, r.ms - (map-1)*220)}));
  const startRef = useRef(performance.now());
  const doneRef = useRef(false);
  const [round, setRound] = useState(0);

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
  const remaining = useCountdown(
    board.ms,
    () => finish(false, `Time ran out on round ${round + 1} of ${boards.length}.`),
    true,
    round,
    boost,
  );

  const tap = (index) => {
    if (doneRef.current) return;
    if (index !== board.oddIndex) {
      return finish(
        false,
        `Wrong tile on round ${round + 1}: the imposter was the odd one in that ${board.size}×${board.size} grid.`,
      );
    }
    if (round === boards.length - 1) return finish(true);
    setRound((r) => r + 1);
  };

  return (
    <LevelFrame prompt="Find the imposter" sub={`Round ${round + 1} of ${boards.length} — the grid keeps growing.`}>
      <TimerBar remaining={remaining} total={board.ms} className="mb-6" />
      <div
        className="mx-auto grid gap-1.5"
        style={{ gridTemplateColumns: `repeat(${board.size}, minmax(0, 1fr))`, maxWidth: 340 }}
      >
        {Array.from({ length: board.total }).map((_, i) => (
          <button
            key={`${round}-${i}`}
            onClick={() => tap(i)}
            className={cn(
              "flex aspect-square items-center justify-center rounded-lg border border-white/10 bg-white/[0.04]",
              "text-2xl transition-transform active:scale-90 sm:text-3xl",
            )}
          >
            {i === board.oddIndex ? board.odd : board.base}
          </button>
        ))}
      </div>
    </LevelFrame>
  );
}