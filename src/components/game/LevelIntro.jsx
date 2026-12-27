import { useEffect, useState } from "react";
import { LEVEL_META } from "@/lib/gameData";
import { levelHow, t, useLang } from "@/lib/i18n";
import { t3 } from "@/lib/i18n3";
import { t4 } from "@/lib/i18n4";
import { cn } from "@/lib/utils";
import { fr } from "@/lib/firstRun";
import { slotGame } from "@/lib/mapTwists";
import { t5 } from "@/lib/i18n5";
import { t6 } from "@/lib/i18n6";

// Visual intro before every level: big icon, how-to in the player's
// language, countdown bar + skip button. The Level 10 boss gets 8 seconds
// and a numbered list of all five phases, so nobody meets a new rule cold.
const SLOT_ICONS = {
  tapOrder: "🧊", patternEcho: "🛰️", arrowRush: "🏹",
  pairs: "🃏", count: "✨", sort: "📏", next: "🧩", balance: "⚖️", whack: "🔨",
};
const SLOT_I18N5 = { tapOrder: "tapOrder", patternEcho: "pattern", arrowRush: "arrow" };

export function LevelIntro({ level, map = 1, breather = false, lives = 3, onSkip, firstRun = false, celebrateFirstWin = false, durationSec }) {
  const lang = useLang();
  const slot = slotGame(map, level);
  const slotName = slot
    ? (SLOT_I18N5[slot] ? t5(lang, `${SLOT_I18N5[slot]}Name`) : t6(lang, `${slot}Name`))
    : null;
  const slotHow = slot
    ? (SLOT_I18N5[slot] ? t5(lang, `${SLOT_I18N5[slot]}How`) : t6(lang, `${slot}How`))
    : null;
  const meta = LEVEL_META[level - 1];
  const boss = level === 10;
  const duration = durationSec || (boss ? 8 : 5);
  const tutorial = firstRun && level <= 3;
  const [left, setLeft] = useState(duration);
  useEffect(() => {
    setLeft(duration);
    const started = Date.now();
    const id = window.setInterval(() => {
      const remain = Math.max(0, duration - (Date.now() - started) / 1000);
      setLeft(remain);
      if (remain <= 0) window.clearInterval(id);
    }, 50);
    return () => window.clearInterval(id);
  }, [level, duration]);

  return (
    <div onClick={onSkip} className="fixed inset-0 z-40 flex h-[100dvh] cursor-pointer flex-col items-center justify-center overflow-hidden px-5 py-2"
      style={{ background: boss
        ? "linear-gradient(180deg,#450a0a,#7f1d1d 55%,#312e81)"
        : "linear-gradient(180deg,#312e81,#5b21b6 52%,#2563eb)" }}
      role="dialog" aria-label={`${t(lang, "level")} ${level}: ${t3(lang, `levelName${level}`)}`}>
      <div className="rays pointer-events-none absolute left-1/2 top-[38%] h-96 w-96 -translate-x-1/2 -translate-y-1/2" />
      <p className={cn("font-heading relative shrink-0 text-base font-extrabold uppercase tracking-[0.35em] text-outline-sm",
        boss ? "text-rose-300" : "text-amber-300")}>
        {boss ? `💀 ${t(lang, "boss")}` : breather ? `😮‍💨 ${t(lang, "breathe")}` : `${t(lang, "level")} ${level} / 10`}
      </p>
      {/* goal gradient: 10 dots, beaten traps filled, boss is the skull */}
      <div className="relative mt-1.5 flex shrink-0 items-center gap-1" dir="ltr" aria-hidden="true">
        {Array.from({ length: 10 }, (_, i) => i + 1).map((n) => (
          <span key={n} className={cn("grid place-items-center rounded-full border-2 font-black",
            n === 10 ? "h-6 w-6 text-[11px]" : "h-4 w-4 text-[9px]",
            n < level ? "border-emerald-200 bg-emerald-500 text-white"
            : n === level ? "animate-pulse border-amber-200 bg-amber-400 text-indigo-950"
            : "border-white/50 bg-white/10 text-white/60")}>
            {n === 10 ? "💀" : n < level ? "✓" : n}
          </span>
        ))}
      </div>
      <div className={cn("animate-mascot relative grid shrink-0 place-items-center rounded-full border-4 border-white bg-gradient-to-b from-sky-300 to-blue-600 shadow-[0_10px_0_rgba(30,27,75,.55),0_24px_40px_rgba(0,0,0,.4)]",
        boss || tutorial || celebrateFirstWin
          ? "mt-1 h-[clamp(3.2rem,13dvh,6rem)] w-[clamp(3.2rem,13dvh,6rem)] text-[clamp(2.2rem,8dvh,3.4rem)]"
          : "mt-2 h-[clamp(6rem,22dvh,9rem)] w-[clamp(6rem,22dvh,9rem)] text-[clamp(3.4rem,13dvh,5rem)]")}>
        {slot ? SLOT_ICONS[slot] : meta.icon}
      </div>
      {slot && map > 1 && (
        <p className="relative mt-2 shrink-0 rounded-full border-2 border-white bg-rose-600 px-3.5 py-1 text-sm font-black uppercase tracking-wide text-white">
          🆕 {t6(lang, "newTrapsHere")}
        </p>
      )}
      <h2 className={cn("font-heading text-outline relative shrink-0 text-center font-extrabold uppercase leading-tight text-white",
        boss ? "mt-1.5 text-[clamp(1.45rem,5dvh,2.2rem)]" : "mt-3 text-[clamp(1.7rem,6dvh,2.4rem)]")}>
        {slot ? slotName : t3(lang, `levelName${level}`)}
      </h2>
      {map > 1 && (
        <p className="relative mt-1.5 max-w-sm shrink-0 rounded-2xl border-2 border-amber-200 bg-black/45 px-3.5 py-1.5 text-center text-[clamp(0.8rem,2.7dvh,0.98rem)] font-black leading-snug text-amber-100">
          {t5(lang, `twistName${map}`)} — {t5(lang, `twistDesc${map}`)}
        </p>
      )}
      {boss ? (
        <>
          <ol className="panel-cartoon relative mt-2 w-full max-w-sm shrink-0 space-y-0.5 px-4 py-2.5 text-start">
            {[1, 2, 3, 4, 5].map((p) => (
              <li key={p} className="flex items-baseline gap-2 text-[clamp(0.75rem,2.7dvh,1rem)] font-extrabold leading-snug text-indigo-950">
                <span className="font-heading shrink-0 text-rose-600">{p}.</span>
                <span>{t3(lang, `bossStep${p}`)}</span>
              </li>
            ))}
          </ol>
          <p className="relative mt-2 shrink-0 rounded-full border-2 border-rose-200 bg-rose-600 px-3.5 py-1 text-[clamp(0.85rem,2.8dvh,1rem)] font-black text-white">
            {t3(lang, "bossOneMistake")}
          </p>
        </>
      ) : (
        <div className="panel-cartoon relative mt-2 max-w-sm shrink-0 px-5 py-3 text-center">
          <p className="text-[clamp(1rem,3.4dvh,1.2rem)] font-extrabold leading-snug text-indigo-950">{slot ? slotHow : levelHow(lang, level)}</p>
        </div>
      )}
      {celebrateFirstWin && (
        <div role="status" className="animate-result-pop relative mt-2.5 w-full max-w-sm shrink-0 rounded-3xl border-4 border-white bg-gradient-to-b from-emerald-600 to-emerald-800 px-4 py-2.5 text-center shadow-[0_8px_0_rgba(6,78,59,.55)]">
          <p className="font-heading text-[clamp(1.25rem,4.5dvh,1.7rem)] font-extrabold leading-tight text-white">{fr(lang, "firstWin")}</p>
          <p className="mt-0.5 text-[clamp(0.85rem,2.8dvh,1rem)] font-bold leading-snug text-emerald-50">{fr(lang, "firstWinSub", { n: level })}</p>
        </div>
      )}
      {tutorial && (
        <div className="relative mt-2.5 w-full max-w-sm shrink-0 rounded-3xl border-2 border-amber-200 bg-black/35 px-4 py-2.5 text-center">
          <div className="flex items-center justify-center gap-1.5" dir="ltr" aria-hidden="true">
            {[1, 2, 3].map((n) => (
              <span key={n} className={cn("grid h-7 w-7 place-items-center rounded-full border-2 text-sm font-black",
                n < level ? "border-emerald-200 bg-emerald-700 text-white"
                : n === level ? "border-amber-200 bg-amber-400 text-indigo-950"
                : "border-white/50 bg-white/10 text-white/70")}>
                {n < level ? "✓" : n}
              </span>
            ))}
          </div>
          <p className="mt-1.5 text-[clamp(0.85rem,2.9dvh,1rem)] font-bold leading-snug text-amber-100">
            {fr(lang, "coach")}: {fr(lang, `tip${level}`)}
          </p>
          <p className="mt-1 text-[clamp(0.85rem,2.9dvh,1rem)] font-black leading-snug text-white">
            {fr(lang, `goal${level}`)}
          </p>
        </div>
      )}
      {level === 1 && !tutorial && (
        <p className="relative mt-2.5 shrink-0 rounded-full border-2 border-white/70 bg-black/35 px-3.5 py-1 text-sm font-black text-white">
          {t4(lang, "intro_goal", { n: lives })}
        </p>
      )}
      <p className={cn("font-heading relative shrink-0 font-extrabold text-white text-outline-sm",
        boss ? "mt-2 text-lg" : "mt-3 text-xl")}>
        {t(lang, "getReady")} {Math.ceil(left)}
      </p>
      <div className="relative mt-1.5 h-4 w-64 shrink-0 overflow-hidden rounded-full border-[2.5px] border-white bg-black/40" aria-hidden="true">
        <div className="h-full rounded-full bg-gradient-to-r from-emerald-300 to-amber-300"
          style={{ width: `${(left / duration) * 100}%`, transition: "width 50ms linear" }} />
      </div>
      <button onClick={(e) => { e.stopPropagation(); onSkip(); }} autoFocus
        className={cn("btn-3d btn-pink relative shrink-0 px-10 text-xl", boss ? "mt-2.5 py-2.5" : "mt-4 py-3")}>
        {t(lang, "skip")}
      </button>
      <p className="relative mt-1.5 hidden shrink-0 text-xs font-bold text-white/85 [@media(hover:hover)]:block">{t4(lang, "a11y_kbdHint")}</p>
    </div>
  );
}

export default LevelIntro;
