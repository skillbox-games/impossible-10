import { LEVEL_META } from "@/lib/gameData";
import { cn } from "@/lib/utils";

export function LevelIntro({ level, breather = false }) {
  const meta = LEVEL_META[level - 1];
  const boss = level === 10;
  return (
    <div className="fixed inset-0 z-40 flex flex-col items-center justify-center bg-[#0a0714]/97 px-6">
      <p
        className={cn(
          "font-heading text-sm uppercase tracking-[0.4em]",
          boss ? "text-rose-400" : "text-emerald-400/80",
        )}
      >
        {boss ? "Final boss" : breather ? "Breathe" : "Level"}
      </p>
      <h2
        className={cn(
          "font-heading mt-2 animate-pop-in text-[6.5rem] leading-none",
          boss ? "text-rose-500 neon-text" : "text-white neon-text-soft",
        )}
      >
        {level}
      </h2>
      <p className="font-heading mt-3 text-xl uppercase tracking-wide text-white">{meta.name}</p>
      <p className="mt-2 max-w-xs text-center text-sm text-white/45">
        {breather ? "That one was mean. Shake it off — next trap incoming." : meta.tag}
      </p>
      <div className="mt-8 flex gap-1.5">
        {[0, 1, 2].map((i) => (
          <span
            key={i}
            className="h-1.5 w-6 animate-pulse rounded-full bg-white/25"
            style={{ animationDelay: `${i * 160}ms` }}
          />
        ))}
      </div>
    </div>
  );
}

export default LevelIntro;