import { useEffect, useState } from "react";
import { useProfile } from "@/lib/ProfileContext";
import { cn } from "@/lib/utils";

const LINES = {
  home: [
    "Only 1% beat Level 10. You look like a 2%.",
    "Ten traps. Three hearts. Zero mercy.",
    "I've watched 4,102 people fail today. No pressure.",
    "The button is right there. So was the trap.",
    "Confidence detected. Skill unverified.",
  ],
  map: [
    "Each node is a different way to humiliate you.",
    "Level 10 is not a level. It's a verdict.",
    "Green nodes are memories. Grey ones are warnings.",
    "You can't skip the boss. I checked.",
  ],
  shop: [
    "Buy a shield. Your reflexes won't save you.",
    "Skins don't make you faster. They make you look faster.",
    "Gems are rare. Like your good runs.",
    "The chest is honest. The game is not.",
  ],
  tournament: [
    "Weekly glory. Weekly disappointment. Your call.",
    "Bots don't sleep. Well. SleepySloth99 does.",
    "Top 3 get gems. Everyone else gets character growth.",
  ],
  fail: [
    "That was a choice. A bad one.",
    "Your thumbs are filing a complaint.",
    "You blinked. Rookie mistake.",
  ],
  win: [
    "You actually did it. I'm as shocked as you.",
    "The 1% has a new member. Screenshot it.",
    "Certified impossible. Please stop flexing.",
  ],
};

export function Mascot({ mood = "home", message, size = "md", className }) {
  const { profile } = useProfile();
  const [line, setLine] = useState(LINES[mood]?.[0] || "");

  useEffect(() => {
    const pool = LINES[mood] || LINES.home;
    setLine(pool[Math.floor(Math.random() * pool.length)]);
  }, [mood]);

  if (profile && profile.mascot_on === false) return null;

  const text = message || line;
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