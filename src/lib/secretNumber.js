// Level 8 — Secret Number (pure generator, audited by scripts/audit.mjs).
//
// Anti-exploit design (the old Higher/Lower level auto-filled the middle
// guess, so mashing GUESS always won, and failing printed the secret):
//   * 3 rounds, 5 shuffled options per round, decoys close to the secret.
//   * Exactly 2 clues per round, from different families. NEITHER clue
//     alone identifies the secret (each matches 2-4 of the 5 options);
//     only both together match exactly one option. No extra free hints.
//   * One wrong tap = death (enforced by the component), so mashing one
//     spot passes with probability (1/5)^3 = 0.8%, and options are
//     reshuffled every round.
//   * Nothing here or in the fail strings reveals the secret: a fail only
//     says a clue was broken. The paid hint (component) eliminates one
//     decoy, never names the secret.
// Difficulty scales with the map: bigger numbers, tighter decoys.

import { shuffle } from "./gameLogic.js";

export const SECRET_ROUNDS = 3;
export const SECRET_OPTIONS = 5;

const digitSum = (n) => String(n).split("").reduce((a, c) => a + Number(c), 0);

// Candidate clues that are TRUE of the secret. `key`/`value` render via
// t3(lang, key).replace("{n}", value); `test` is the logic the audit runs.
function candidateClues(rng, secret) {
  const clues = [
    { fam: "sum", key: "l8ClueDigitSum", value: digitSum(secret),
      test: (n) => digitSum(n) === digitSum(secret) },
    { fam: "parity", key: secret % 2 === 0 ? "l8ClueEven" : "l8ClueOdd", value: null,
      test: (n) => n % 2 === secret % 2 },
  ];
  for (const k of shuffle(rng, [3, 4, 5, 6, 7, 8, 9]).slice(0, 4)) {
    clues.push(secret % k === 0
      ? { fam: "div", key: "l8ClueDivisible", value: k, test: (n) => n % k === 0 }
      : { fam: "div", key: "l8ClueNotDivisible", value: k, test: (n) => n % k !== 0 });
  }
  // Bounds are offset from the secret by a random gap — never centred on
  // it, so "closest to the middle of the range" cannot leak the answer.
  for (const d of shuffle(rng, [3, 6, 10, 15, 21]).slice(0, 2)) {
    const bound = secret - d;
    clues.push({ fam: "bound", key: "l8ClueAbove", value: bound, test: (n) => n > bound });
  }
  for (const d of shuffle(rng, [3, 6, 10, 15, 21]).slice(0, 2)) {
    const bound = secret + d;
    clues.push({ fam: "bound", key: "l8ClueBelow", value: bound, test: (n) => n < bound });
  }
  return shuffle(rng, clues);
}

function makeRound(rng, map) {
  const lo = 18 + map * 7; // map 1: 25-140 · map 10: 88-545
  const hi = 95 + map * 45;
  const spread = Math.max(12, 30 - map * 2); // decoys hug tighter on later maps
  const offsets = [2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 14, 15, 16, 18, 20, 21, 24, 27]
    .filter((d) => d <= spread);
  // Simulation (audit §26): a valid pair turns up within ~1 attempt on
  // every map; 300 attempts is a generous bound, never hit in practice.
  for (let attempt = 0; attempt < 300; attempt++) {
    const secret = lo + Math.floor(rng() * (hi - lo + 1));
    const pool = shuffle(rng, offsets.flatMap((d) => [secret - d, secret + d])
      .filter((n) => n >= 11));
    const decoys = [...new Set(pool)].slice(0, SECRET_OPTIONS - 1);
    if (decoys.length < SECRET_OPTIONS - 1) continue;
    const options = [secret, ...decoys];
    const clues = candidateClues(rng, secret);
    for (let i = 0; i < clues.length; i++) {
      for (let j = i + 1; j < clues.length; j++) {
        if (clues[i].fam === clues[j].fam) continue;
        const m1 = options.filter(clues[i].test).length;
        const m2 = options.filter(clues[j].test).length;
        const both = options.filter((n) => clues[i].test(n) && clues[j].test(n));
        // Each clue alone must leave 2-4 candidates (limited hints: one
        // clue is never enough, and never useless); together, exactly one.
        if (both.length === 1 && both[0] === secret
          && m1 >= 2 && m1 <= 4 && m2 >= 2 && m2 <= 4) {
          return { secret, options: shuffle(rng, options), clues: [clues[i], clues[j]] };
        }
      }
    }
  }
  // Unreachable per simulation; fail loudly in dev rather than ship a
  // round with no unique solution.
  throw new Error("secretNumber: no valid round generated");
}

export function makeSecretRounds(rng, map = 1) {
  const m = Math.min(10, Math.max(1, Math.floor(map) || 1));
  return Array.from({ length: SECRET_ROUNDS }, () => makeRound(rng, m));
}
