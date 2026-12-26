import { useEffect, useState } from "react";
import { Link, createFileRoute } from "@tanstack/react-router";
import { ArrowLeft } from "lucide-react";
import { GameEngine } from "@/components/game/GameEngine";
import { Starfield } from "@/components/layout/Starfield";
import { NICK_KEY } from "@/lib/gameData";
import { normalizeNick, todayKey } from "@/lib/gameLogic";
import { getLang, useLang } from "@/lib/i18n";
import { t3 } from "@/lib/i18n3";
import { useProfile } from "@/lib/ProfileContext";

export const Route = createFileRoute("/play")({
  validateSearch: (search) => ({
    nick: typeof search.nick === "string" ? search.nick : "",
    daily: typeof search.daily === "string" ? search.daily : "",
    bot: typeof search.bot === "string" ? search.bot : "",
    map: Number(search.map) || 0,
  }),
  head: () => ({ meta: [{ title: `${t3(getLang() || "en", "playing")} — TRAP TOWN 10` }] }),
  component: PlayPage,
});

function PlayPage() {
  const lang = useLang();
  const { profile, ready } = useProfile();
  const { nick, daily, bot, map } = Route.useSearch();
  const [storedNick, setStoredNick] = useState("");

  useEffect(() => {
    setStoredNick(window.localStorage.getItem(NICK_KEY) || "");
  }, []);

  const name = profile?.nickname || normalizeNick(nick) || normalizeNick(storedNick) || t3(lang, "anonymous");
  const isDaily = Boolean(daily) && daily === todayKey();
  const dateKey = todayKey();
  const unlockedMap = Math.min(10, Math.max(1, profile?.unlocked_map || 1));

  return (
    <div className="play-screen flex h-[100dvh] flex-col overflow-hidden">
      <div className="play-topbar mx-auto flex w-full max-w-md shrink-0 items-center justify-between px-4 pt-2 sm:max-w-xl lg:max-w-2xl">
        <Link
          to="/"
          className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-[0.18em] text-white/40 transition-colors hover:text-white/70"
        >
          <ArrowLeft className="h-3.5 w-3.5 rtl:rotate-180" /> {t3(lang, "home")}
        </Link>
        <span className="text-xs font-bold uppercase tracking-[0.18em] text-white/25">
          {isDaily ? t3(lang, "dailyDate").replace("{date}", dateKey) : t3(lang, "classicRun")}
        </span>
      </div>
      {ready ? (
        <GameEngine
          key={`${isDaily ? dateKey : "classic"}-${bot || "solo"}-${Math.min(unlockedMap, Math.max(1, map || 1))}-${name}`}
          nick={name}
          daily={isDaily}
          dateKey={dateKey}
          bot={bot.slice(0, 32)}
          map={Math.min(unlockedMap, Math.max(1, map || 1))}
        />
      ) : (
        <div className="flex flex-1 items-center justify-center" aria-busy="true">
          <span className="animate-bounce-soft text-6xl">🦊</span>
        </div>
      )}
      <Starfield />
    </div>
  );
}