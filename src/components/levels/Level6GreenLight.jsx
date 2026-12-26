import { useEffect, useRef, useState } from "react";
import { LevelFrame, TimerBar, inMountGrace, useCountdown, usePausableTimers, useShiftOnResume } from "./shared";
import { cn } from "@/lib/utils";
import { useLang } from "@/lib/i18n";
import { t3 } from "@/lib/i18n3";

// Fake flashes are NEVER green — green always means TAP.
const FAKE_COLORS = ["#ff3b5c", "#38bdf8", "#ffd23b", "#a855f7", "#fb923c", "#f472b6"];

export default function Level6GreenLight({ rng, onDone, map = 1, paused = false }) {
  const lang = useLang();
  const LIMIT = Math.max(300, 600 - (map - 1) * 38); // 300ms floor: median tap reaction + display lag
  const startRef = useRef(performance.now());
  const greenAt = useRef(0);
  const doneRef = useRef(false);
  const [phase, setPhase] = useState("wait");
  const [flash, setFlash] = useState(null);
  const [reaction, setReaction] = useState(null);
  const [greenKey, setGreenKey] = useState(0);
  // Reaction window: fake/green schedule freezes, greenAt shifts on
  // resume and the countdown stops — pausing on green buys nothing.
  const timers = usePausableTimers(paused);
  useShiftOnResume(paused, startRef, greenAt);

  useEffect(() => {
    const ids = [];
    const fakes = 2 + Math.floor(map / 2) + Math.floor(rng() * 3);
    let t = 700;
    for (let i = 0; i < fakes; i++) {
      const color = FAKE_COLORS[Math.floor(rng() * FAKE_COLORS.length)];
      ids.push(timers.later(t, () => setFlash(color)));
      ids.push(timers.later(t + 240, () => setFlash(null)));
      t += 380 + Math.floor(rng() * 520);
    }
    ids.push(
      timers.later(t + 320, () => {
        setFlash(null);
        setPhase("green");
        greenAt.current = performance.now(); setGreenKey((k) => k + 1);
      }),
    );
    return () => ids.forEach((id) => timers.clear(id));
  }, []);

  const finish = (pass, why = "") => {
    if (doneRef.current) return;
    doneRef.current = true;
    onDone(pass, performance.now() - startRef.current, why);
  };

  const timer = useCountdown(LIMIT, () => { if (phase === "green") { setPhase("done"); finish(false, t3(lang, "l6FailSlow").replace("{x}", LIMIT).replace("{y}", LIMIT)); } }, phase === "green" && !paused, greenKey);
  const tap = () => {
    if (paused || doneRef.current || inMountGrace(startRef)) return;
    if (phase !== "green") {
      setPhase("early");
      finish(
        false,
        t3(lang, "l6FailEarly"),
      );
      return;
    }
    const ms = performance.now() - greenAt.current;
    setReaction(ms);
    setPhase("done");
    if (ms > LIMIT) finish(false, t3(lang, "l6FailSlow").replace("{x}", Math.round(ms)).replace("{y}", LIMIT));
    else finish(true);
  };

  const bg = phase === "green" ? "#00e58a" : flash;

  return (
    <LevelFrame prompt={t3(lang, "l6Prompt")} sub={t3(lang, "l6Sub").replace("{n}", LIMIT)}>
      <div className="mb-3 flex h-[clamp(2.6rem,7dvh,3.4rem)] shrink-0 items-start">{phase === "green" && <TimerBar timer={timer} />}</div>
      <button
        data-kbd-primary
        aria-keyshortcuts="Space"
        onClick={tap}
        disabled={phase === "done"}
        className={cn(
          "font-heading relative flex h-[clamp(13rem,44dvh,18rem)] w-full shrink-0 flex-col items-center justify-center overflow-hidden rounded-3xl border-2 transition-colors duration-150 active:scale-[0.99]",
          phase === "green" || flash
            ? "border-emerald-300 text-[#04140e]"
            : "border-white/15 bg-white/[0.04] text-white",
        )}
        style={bg ? { backgroundColor: bg, borderColor: bg } : undefined}
      >
        <span className={cn("text-[clamp(2.2rem,8dvh,3.2rem)] font-extrabold uppercase leading-none tracking-tight", !flash && phase !== "green" && "text-outline-sm")}>
          {phase === "green"
            ? t3(lang, "tapNow")
            : phase === "early"
              ? t3(lang, "tooEarly")
              : phase === "done"
                ? t3(lang, "niceBang")
                : t3(lang, "wait")}
        </span>
        <span
          className={cn(
            "mt-2 text-xs font-bold uppercase tracking-[0.25em]",
            phase === "green" || flash ? "text-[#04140e]/80" : "text-white/70",
          )}
        >
          {phase === "green"
            ? t3(lang, "now")
            : phase === "early"
              ? t3(lang, "tappedLie")
              : phase === "done"
                ? t3(lang, "reactionMs").replace("{n}", Math.round(reaction || 0))
                : t3(lang, "doNotTap")}
        </span>
        {phase === "wait" && (
          <span className="absolute bottom-6 text-2xl opacity-40">🫥</span>
        )}
      </button>
      {phase === "done" && reaction && (
        <p className="animate-pop-in mt-3 text-center text-sm text-emerald-300">
          {reaction < 300 ? t3(lang, "inhuman") : reaction < 550 ? t3(lang, "sharpReflexes") : t3(lang, "hesitated")}
        </p>
      )}
    </LevelFrame>
  );
}