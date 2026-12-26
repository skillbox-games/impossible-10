import { useEffect, useState } from "react";
import { useProfile } from "@/lib/ProfileContext";
import { cn } from "@/lib/utils";
import { useLang } from "@/lib/i18n";
import { t3 } from "@/lib/i18n3";

const LINE_COUNTS = { home: 5, map: 4, shop: 4, tournament: 3, fail: 3, win: 3 };

export function Mascot({ mood = "home", message, size = "md", className }) {
  const { profile } = useProfile();
  const lang = useLang();
  const [lineIdx, setLineIdx] = useState(0);

  useEffect(() => {
    const count = LINE_COUNTS[mood] || LINE_COUNTS.home;
    setLineIdx(Math.floor(Math.random() * count));
  }, [mood]);

  if (profile && profile.mascot_on === false) return null;

  const text = message || t3(lang, `mascot_${LINE_COUNTS[mood] ? mood : "home"}${lineIdx}`);
  const dims = size === "lg" ? "h-16 w-16 text-4xl" : "h-12 w-12 text-2xl";

  return (
    <div className={cn("flex items-start gap-3", className)}>
      <div
        className={cn(
          "animate-bounce-soft grid shrink-0 place-items-center rounded-full border-[3px] border-white bg-gradient-to-b from-sky-300 to-blue-600 shadow-[0_6px_0_rgba(30,27,75,.5)]",
          dims,
        )}
        aria-hidden="true"
      >
        <span>🦊</span>
      </div>
      <div className="panel-cartoon relative min-w-0 px-3.5 py-2.5">
        <p className="text-sm font-bold leading-snug text-indigo-950">{text}</p>
      </div>
    </div>
  );
}

export default Mascot;