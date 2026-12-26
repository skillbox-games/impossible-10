import { useEffect, useState } from "react";
import { LEVEL_META } from "@/lib/gameData";
import { levelHow, t, useLang } from "@/lib/i18n";
import { t3 } from "@/lib/i18n3";
import { cn } from "@/lib/utils";

// 5-second visual intro before every level: big icon, one-line how-to in
// the player's language, countdown bar + skip button.
export function LevelIntro({ level, breather = false, onSkip }) {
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
    <div className="fixed inset-0 z-40 flex flex-col items-center justify-center overflow-hidden px-6"
      style={{ background: boss
        ? "linear-gradient(180deg,#450a0a,#7f1d1d 55%,#312e81)"
        : "linear-gradient(180deg,#312e81,#5b21b6 52%,#2563eb)" }}
      role="dialog" aria-label={`${t(lang, "level")} ${level}: ${t3(lang, `levelName${level}`)}`}>
      <div className="rays pointer-events-none absolute left-1/2 top-[38%] h-96 w-96 -translate-x-1/2 -translate-y-1/2" />
      <p className={cn("font-heading relative text-base font-extrabold uppercase tracking-[0.35em] text-outline-sm",
        boss ? "text-rose-300" : "text-amber-300")}>
        {boss ? `💀 ${t(lang, "boss")}` : breather ? `😮‍💨 ${t(lang, "breathe")}` : `${t(lang, "level")} ${level} / 10`}
      </p>
      <div className="animate-mascot relative mt-3 grid h-36 w-36 place-items-center rounded-full border-4 border-white bg-gradient-to-b from-sky-300 to-blue-600 text-[80px] shadow-[0_10px_0_rgba(30,27,75,.55),0_24px_40px_rgba(0,0,0,.4)]">
        {meta.icon}
      </div>
      <h2 className="font-heading text-outline relative mt-4 text-center text-4xl font-extrabold uppercase text-white">
        {t3(lang, `levelName${level}`)}
      </h2>
      <div className="panel-cartoon relative mt-3 max-w-sm px-5 py-3.5 text-center">
        <p className="text-lg font-extrabold leading-snug text-indigo-950">{levelHow(lang, level)}</p>
      </div>
      <p className="font-heading relative mt-4 text-xl font-extrabold text-white text-outline-sm">
        {t(lang, "getReady")} {Math.ceil(left)}
      </p>
      <div className="relative mt-2 h-4 w-64 overflow-hidden rounded-full border-[2.5px] border-white bg-black/40" aria-hidden="true">
        <div className="h-full rounded-full bg-gradient-to-r from-emerald-300 to-amber-300"
          style={{ width: `${(left / 5) * 100}%`, transition: "width 50ms linear" }} />
      </div>
      <button onClick={onSkip} autoFocus
        className="btn-3d btn-pink relative mt-6 px-10 py-3.5 text-xl">
        {t(lang, "skip")}
      </button>
    </div>
  );
}

export default LevelIntro;
