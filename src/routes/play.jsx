import { useEffect, useState } from "react";
import { Link, createFileRoute } from "@tanstack/react-router";
import { ArrowLeft } from "lucide-react";
import { GameEngine } from "@/components/game/GameEngine";
import { Starfield } from "@/components/layout/Starfield";
import { NICK_KEY } from "@/lib/gameData";
import { normalizeNick, todayKey } from "@/lib/gameLogic";

export const Route = createFileRoute("/play")({
  validateSearch: (search) => ({
    nick: typeof search.nick === "string" ? search.nick : "",
    daily: typeof search.daily === "string" ? search.daily : "",
    bot: typeof search.bot === "string" ? search.bot : "",
  }),
  head: () => ({ meta: [{ title: "Playing — IMPOSSIBLE 10" }] }),
  component: PlayPage,
});

function PlayPage() {
  const { nick, daily, bot } = Route.useSearch();
  const [storedNick, setStoredNick] = useState("");

  useEffect(() => {
    setStoredNick(window.localStorage.getItem(NICK_KEY) || "");
  }, []);

  const name = normalizeNick(nick) || normalizeNick(storedNick) || "Anonymous";
  const isDaily = Boolean(daily);
  const dateKey = daily || todayKey();

  return (
    <div className="min-h-screen">
      <div className="mx-auto flex w-full max-w-md items-center justify-between px-4 pt-3">
        <Link
          to="/"
          className="inline-flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-[0.18em] text-white/40 transition-colors hover:text-white/70"
        >
          <ArrowLeft className="h-3.5 w-3.5" /> Home
        </Link>
        <span className="text-[10px] font-bold uppercase tracking-[0.18em] text-white/25">
          {isDaily ? `daily · ${dateKey}` : "classic run"}
        </span>
      </div>
      <GameEngine
        key={`${isDaily ? dateKey : "classic"}-${bot || "solo"}`}
        nick={name}
        daily={isDaily}
        dateKey={dateKey}
        bot={bot}
      />
      <Starfield />
    </div>
  );
}