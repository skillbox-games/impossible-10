import { LEVEL_META } from "@/lib/gameData";
import { cn } from "@/lib/utils";
import { t, useLang } from "@/lib/i18n";

const POINTS = LEVEL_META.map((_, i) => ({
  x: 160 + 100 * Math.sin(i * 1.15),
  y: 46 + i * 56,
}));

const PATH = POINTS.reduce((acc, p, i) => {
  if (i === 0) return `M ${p.x} ${p.y}`;
  const prev = POINTS[i - 1];
  return `${acc} Q ${prev.x} ${(prev.y + p.y) / 2} ${p.x} ${p.y}`;
}, "");

export function LevelPath({ best = 0, selected, onSelect }) {
  const lang = useLang();
  return (
    <div className="relative mx-auto" style={{ width: 320, height: 600 }}>
      <svg
        viewBox="0 0 320 600"
        className="absolute inset-0 h-full w-full"
        aria-hidden="true"
      >
        <defs>
          <linearGradient id="pathGrad" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#e840ff" stopOpacity="0.65" />
            <stop offset="50%" stopColor="#22d3ee" stopOpacity="0.55" />
            <stop offset="100%" stopColor="#ff3b5c" stopOpacity="0.7" />
          </linearGradient>
        </defs>
        <path d={PATH} fill="none" stroke="url(#pathGrad)" strokeWidth="3" strokeDasharray="7 9" strokeLinecap="round" />
      </svg>

      {POINTS.map((p, i) => {
        const n = i + 1;
        const beaten = n <= best;
        const current = n === best + 1;
        const locked = n > best + 1;
        const boss = n === 10;
        return (
          <button
            key={n}
            aria-label={t(lang, "cards_levelAria").replace("{n}", n)}
            onClick={() => onSelect(n)}
            style={{ left: p.x, top: p.y }}
            className={cn(
              "absolute grid h-12 w-12 -translate-x-1/2 -translate-y-1/2 place-items-center rounded-full border-2 transition-all active:scale-95",
              beaten && "border-emerald-400/70 bg-emerald-400/20 text-emerald-200",
              current && "animate-pulse-ring border-white bg-white/15 text-white",
              locked && "border-white/15 bg-black/40 text-white/55",
              boss && (locked ? "border-rose-500/40 text-rose-300/50" : "border-rose-500 text-rose-300"),
              selected === n && "scale-110 ring-2 ring-white/50",
            )}
          >
            <span className="font-heading text-sm leading-none">{n}</span>
            {beaten && (
              <span className="absolute -bottom-1 -right-1 grid h-4 w-4 place-items-center rounded-full bg-emerald-400 text-[8px] text-[#0a0714]">
                ✓
              </span>
            )}
            {locked && (
              <span className="absolute -bottom-1 -right-1 text-sm">🔒</span>
            )}
          </button>
        );
      })}
    </div>
  );
}

export default LevelPath;