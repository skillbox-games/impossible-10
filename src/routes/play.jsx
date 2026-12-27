import { useEffect, useRef, useState } from "react";
import { Link, createFileRoute } from "@tanstack/react-router";
import { ArrowLeft } from "lucide-react";
import { GameEngine } from "@/components/game/GameEngine";
import { Starfield } from "@/components/layout/Starfield";
import { NICK_KEY } from "@/lib/gameData";
import { normalizeNick, todayKey } from "@/lib/gameLogic";
import { getLang, useLang } from "@/lib/i18n";
import { t3 } from "@/lib/i18n3";
import { useProfile } from "@/lib/ProfileContext";
import { safeLocalGet } from "@/lib/storage";
import { peekAdminStart, isAdminUnlocked } from "@/lib/admin";
import { useAuth } from "@/lib/AuthContext";
import { isRegistered } from "@/lib/discount";
import { guestGateBlocked, countGuestGame } from "@/lib/guestGate";
import { WelcomeGate } from "@/components/game/WelcomeGate";

export const Route = createFileRoute("/play")({
  validateSearch: (search) => ({
    nick: typeof search.nick === "string" ? search.nick : "",
    daily: typeof search.daily === "string" ? search.daily : "",
    bot: typeof search.bot === "string" ? search.bot : "",
    map: Number(search.map) || 0,
    // Beat-me duel target (display-only, clamped again in GameEngine).
    rival: typeof search.rival === "string" ? search.rival : "",
    beat: Number(search.beat) || 0,
    lvl: Number(search.lvl) || 0,
  }),
  head: () => ({ meta: [{ title: `${t3(getLang() || "en", "playing")} — TRAP TOWN 10` }] }),
  component: PlayPage,
});

function PlayPage() {
  const lang = useLang();
  const { profile, ready } = useProfile();
  const { user, isLoadingAuth } = useAuth();
  const { nick, daily, bot, map, rival, beat, lvl } = Route.useSearch();
  const [storedNick, setStoredNick] = useState("");

  useEffect(() => {
    setStoredNick(safeLocalGet(NICK_KEY));
  }, []);

  const name = profile?.nickname || normalizeNick(nick) || normalizeNick(storedNick) || t3(lang, "anonymous");
  const isDaily = Boolean(daily) && daily === todayKey();
  const dateKey = todayKey();
  const unlockedMap = Math.min(10, Math.max(1, profile?.unlocked_map || 1));
  // v47: a queued admin jump (owner + code) plays the CHOSEN map even
  // if it is still locked in the profile — otherwise the jump silently
  // fell back to Map 1 and its classic tasks.
  const adminJump = ready ? peekAdminStart(profile?.nickname) : null;
  const playMap = adminJump ? adminJump.map : Math.min(unlockedMap, Math.max(1, map || 1));
  // v53: guests get 3 games; the 4th start is blocked by the
  // registration gate (also on direct /play links and restarts).
  const registered = Boolean(user) || isRegistered(profile) || Boolean(profile?.email);
  const adminBypass = isAdminUnlocked(profile?.nickname) || Boolean(adminJump);
  const gated = ready && !isLoadingAuth && !adminBypass && guestGateBlocked(profile, registered);
  const countedRef = useRef(false);
  useEffect(() => {
    if (!ready || isLoadingAuth || countedRef.current) return;
    countedRef.current = true;
    if (registered || adminBypass || guestGateBlocked(profile, registered)) return;
    // A page reload mid-run is the same game, not a new one.
    try {
      if (window.performance?.getEntriesByType?.("navigation")?.[0]?.type === "reload") return;
    } catch { /* count it */ }
    countGuestGame(profile);
  }, [ready, isLoadingAuth]);

  return (
    <div className="play-screen flex h-[100dvh] flex-col overflow-hidden">
      <div className="play-topbar mx-auto flex w-full max-w-md shrink-0 items-center justify-between px-4 pt-2 sm:max-w-xl lg:max-w-2xl">
        <Link
          to="/"
          className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-[0.18em] text-white/80 transition-colors hover:text-white"
        >
          <ArrowLeft className="h-3.5 w-3.5 rtl:rotate-180" /> {t3(lang, "home")}
        </Link>
        <span className="text-xs font-bold uppercase tracking-[0.18em] text-white/75">
          {isDaily ? t3(lang, "dailyDate").replace("{date}", dateKey) : t3(lang, "classicRun")}
        </span>
      </div>
      {gated ? (
        <WelcomeGate force />
      ) : ready ? (
        <GameEngine
          key={`${isDaily ? dateKey : "classic"}-${bot || "solo"}-${playMap}-${name}-${rival}-${beat}-${lvl}`}
          nick={name}
          daily={isDaily}
          dateKey={dateKey}
          bot={bot.slice(0, 32)}
          beatTarget={lvl > 0 ? { nick: rival, score: beat, level: lvl, daily: isDaily ? dateKey : "" } : null}
          map={playMap}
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