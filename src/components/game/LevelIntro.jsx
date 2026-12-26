import { useEffect, useState } from "react";
import { LEVEL_META } from "@/lib/gameData";
import { levelHow, t, useLang } from "@/lib/i18n";
import { t3 } from "@/lib/i18n3";
import { t2 } from "@/lib/i18n2";
import { t4 } from "@/lib/i18n4";
import { cn } from "@/lib/utils";

// 5-second visual intro before every level: big icon, one-line how-to in
// the player's language, countdown bar + skip button.
export function LevelIntro({ level, breather = false, lives = 3, onSkip }) {
  const meta = LEVEL_META[level - 1];
  const boss = level === 10;
  const lang = useLang();
  const [left, setLeft] = useState(5);
  useEffect(() => {
    setLeft(5);
    const started = Date.now();
    const id = window.setInterval(() => {
      const remain = Math.max(0, 5 - (Date.now() - started) / 1000);
      setLeft(remain);
      if (remain <= 0) window.clearInterval(id);
    }, 50);
    return () => window.clearInterval(id);
  }, [level]);

  return (
    <div className="fixed inset-0 z-40 flex h-[100dvh] flex-col items-center justify-center overflow-hidden px-6 py-3"
      style={{ background: boss
        ? "linear-gradient(180deg,#450a0a,#7f1d1d 55%,#312e81)"
        : "linear-gradient(180deg,#312e81,#5b21b6 52%,#2563eb)" }}
      role="dialog" aria-label={`${t(lang, "level")} ${level}: ${t3(lang, `levelName${level}`)}`}>
      <div className="rays pointer-events-none absolute left-1/2 top-[38%] h-96 w-96 -translate-x-1/2 -translate-y-1/2" />
      <p className={cn("font-heading relative text-base font-extrabold uppercase tracking-[0.35em] text-outline-sm",
        boss ? "text-rose-300" : "text-amber-300")}>
        {boss ? `💀 ${t(lang, "boss")}` : breather ? `😮‍💨 ${t(lang, "breathe")}` : `${t(lang, "level")} ${level} / 10`}
      </p>
      <div className="animate-mascot relative mt-2 grid h-[clamp(6rem,22dvh,9rem)] w-[clamp(6rem,22dvh,9rem)] shrink-0 place-items-center rounded-full border-4 border-white bg-gradient-to-b from-sky-300 to-blue-600 text-[clamp(3.4rem,13dvh,5rem)] shadow-[0_10px_0_rgba(30,27,75,.55),0_24px_40px_rgba(0,0,0,.4)]">
        {meta.icon}
      </div>
      <h2 className="font-heading text-outline relative mt-3 shrink-0 text-center text-[clamp(1.7rem,6dvh,2.4rem)] font-extrabold uppercase leading-tight text-white">
        {t3(lang, `levelName${level}`)}
      </h2>
      <div className="panel-cartoon relative mt-2 max-w-sm shrink-0 px-5 py-3 text-center">
        <p className="text-[clamp(1rem,3.4dvh,1.2rem)] font-extrabold leading-snug text-indigo-950">{levelHow(lang, level)}</p>
      </div>
      {level === 1 && (
        <p className="relative mt-2.5 shrink-0 rounded-full border-2 border-white/70 bg-black/35 px-3.5 py-1 text-sm font-black text-white">
          {t4(lang, "intro_goal", { n: lives })}
        </p>
      )}
      <p className="font-heading relative mt-3 shrink-0 text-xl font-extrabold text-white text-outline-sm">
        {t(lang, "getReady")} {Math.ceil(left)}
      </p>
      <div className="relative mt-2 h-4 w-64 overflow-hidden rounded-full border-[2.5px] border-white bg-black/40" aria-hidden="true">
        <div className="h-full rounded-full bg-gradient-to-r from-emerald-300 to-amber-300"
          style={{ width: `${(left / 5) * 100}%`, transition: "width 50ms linear" }} />
      </div>
      <button onClick={onSkip} autoFocus
        className="btn-3d btn-pink relative mt-4 shrink-0 px-10 py-3 text-xl">
        {t(lang, "skip")}
      </button>
      <p className="relative mt-2 hidden text-xs font-bold text-white/75 [@media(hover:hover)]:block">{t2(lang, "pressSpace")}</p>
    </div>
  );
}

export default LevelIntro;
