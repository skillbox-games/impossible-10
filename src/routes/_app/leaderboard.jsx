import { useEffect, useMemo, useState } from "react";
import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { RefreshCw, Swords } from "lucide-react";
import { useProfile } from "@/lib/ProfileContext";
import { mergeBots } from "@/lib/bots";
import { fetchTop } from "@/lib/leaderboard";
import { leagueFor } from "@/lib/tournaments";
import { VerifiedBadge, useVerifiedNicks } from "@/components/game/VerifiedNick";
import { Link } from "@tanstack/react-router";
import { cn } from "@/lib/utils";
import { t, useLang } from "@/lib/i18n";
import { t2 } from "@/lib/i18n2";
import { t4 } from "@/lib/i18n4";
import { TrophyPass } from "@/components/game/TrophyPass";
import { InvitePopup } from "@/components/game/Popups";
import { IS_PORTAL } from "@/lib/portal";

export const Route = createFileRoute("/_app/leaderboard")({
  head: () => ({
    meta: [
      { title: "Ranks — TRAP TOWN 10" },
      { name: "description", content: "Top 20 survivors of TRAP TOWN 10, plus bot rivals." },
    ],
  }),
  component: RanksPage,
});

function RanksPage() {
  const lang = useLang();
  const { profile } = useProfile();
  const [entries, setEntries] = useState([]);
  const [status, setStatus] = useState("loading");
  const [nonce, setNonce] = useState(0);
  const [invite, setInvite] = useState(false);
  const navigate = useNavigate();

  useEffect(() => {
    let alive = true;
    setStatus("loading");
    fetchTop(100)
      .then((rows) => {
        if (!alive) return;
        setEntries(rows);
        setStatus("ready");
      })
      .catch(() => alive && setStatus("error"));
    return () => {
      alive = false;
    };
  }, [nonce]);

  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);

  const merged = useMemo(() => (mounted ? mergeBots(entries) : []), [entries, mounted]);
  const verifiedNicks = useVerifiedNicks(merged.filter((e) => !e.isBot).map((e) => e.nickname));
  const bots = merged.filter((e) => e.isBot);
  const realShown = merged.length - bots.length;

  return (
    <div>
      <header className="arena-banner px-4 py-5 text-center">
        <div className="animate-bounce-soft relative text-5xl">👑</div>
        <h1 className="font-heading text-outline relative mt-1 text-4xl font-extrabold text-white">{t(lang, "ranks")}</h1>
        <p className="relative mt-1 text-sm font-bold text-white/90 text-outline-sm">
          {leagueFor(profile?.trophies || 0).emoji} {t2(lang, "leagueLine", { name: t2(lang, "league_" + leagueFor(profile?.trophies || 0).id), n: profile?.trophies || 0 })}
        </p>
        <Link to="/tournament" className="btn-3d btn-gold relative mt-3 px-6 py-2.5">{t2(lang, "winTrophies")}</Link>
      </header>

      <TrophyPass />
      <div className="mt-3 flex items-center justify-between">
        <span className="text-xs uppercase tracking-[0.16em] text-white/70">{t2(lang, "top20")}</span>
        <button
          onClick={() => setNonce((n) => n + 1)}
          aria-busy={status === "loading"}
          className="inline-flex min-h-11 items-center gap-1.5 rounded-lg px-3 text-xs font-bold uppercase tracking-[0.16em] text-white/85"
        >
          <RefreshCw className="h-3 w-3" /> {t2(lang, "refresh")}
        </button>
      </div>

      {status === "ready" && merged.length > 0 && (
        <p className="mt-2 text-center text-xs font-black text-white/80" role="status">
          {t4(lang, "social_realBots", { real: realShown, bots: bots.length })}
        </p>
      )}
      {!IS_PORTAL && status === "ready" && realShown === 0 && merged.length > 0 && (
        <div className="mt-2 rounded-2xl border-2 border-dashed border-cyan-300/60 bg-cyan-400/10 px-4 py-4 text-center" role="status">
          <p className="text-sm font-bold leading-snug text-white">{t4(lang, "social_noReal")}</p>
          <button onClick={() => setInvite(true)} disabled={!profile} className="btn-3d btn-pink mt-3 px-6 py-2.5 disabled:opacity-50">{t4(lang, "social_inviteCta")}</button>
        </div>
      )}

      <div className="mt-2 grid gap-1.5">
        {status === "loading" && (
          <div role="status" aria-busy="true" aria-label={t2(lang, "loading")} className="grid gap-1.5">
            {[0, 1, 2, 3, 4].map((i) => <div key={i} className="skeleton-row" aria-hidden="true" />)}
            <p className="py-2 text-center text-sm font-bold text-white/85">{t2(lang, "loading")}</p>
          </div>
        )}
        {status === "error" && (
          <div role="alert" className="rounded-2xl border-2 border-rose-300/50 bg-rose-500/10 px-4 py-6 text-center">
            <p className="text-base font-black text-rose-200">⚠️ {t2(lang, "boardError")}</p>
            <button onClick={() => setNonce((n) => n + 1)} className="btn-3d btn-blue mt-3 min-h-11 px-5 py-2.5">
              <RefreshCw className="h-4 w-4" /> {t2(lang, "refresh")}
            </button>
          </div>
        )}
        {status === "ready" && merged.length === 0 && (
          <p role="status" className="rounded-2xl border-2 border-white/25 bg-white/[0.05] px-4 py-8 text-center text-base font-bold text-white/90">
            👑 {t2(lang, "noScores")}
          </p>
        )}
        {status === "ready" &&
          merged.map((e, i) => {
            const mine = !e.isBot && profile && e.nickname === profile.nickname;
            return (
              <div
                key={e.id || `${e.nickname}-${i}`}
                className={cn(
                  "flex items-center gap-2.5 rounded-xl border px-3 py-2.5",
                  mine
                    ? "border-emerald-400/60 bg-emerald-400/10"
                    : i < 3
                      ? "border-amber-400/30 bg-amber-400/[0.07]"
                      : "border-white/10 bg-white/[0.03]",
                )}
              >
                <span className="w-6 shrink-0 text-center text-sm font-bold text-white/70">
                  {i < 3 ? ["🥇", "🥈", "🥉"][i] : i + 1}
                </span>
                <div className="min-w-0 flex-1">
                  <p className="flex items-center gap-1.5 truncate text-sm font-bold text-white">
                    {e.emoji && <span>{e.emoji}</span>}
                    <span className="truncate">{e.nickname}</span>
                    {!e.isBot && <VerifiedBadge show={verifiedNicks.has((e.nickname || "").toLowerCase()) || Boolean(mine && profile?.user_id)} />}
                    {e.isBot && (
                      <span className="shrink-0 rounded bg-white/10 px-1 text-[10px] font-bold uppercase tracking-wider text-white/70">
                        {t2(lang, "bot")}
                      </span>
                    )}
                    {mine && (
                      <span className="shrink-0 rounded bg-emerald-400/20 px-1 text-[10px] font-bold uppercase tracking-wider text-emerald-300">
                        {t2(lang, "you")}
                      </span>
                    )}
                  </p>
                  <p className="text-xs text-white/70">
                    {e.isBot ? t2(lang, "simulatedRival") : e.mode === "daily" ? t2(lang, "dailyRun") : t2(lang, "classicRun")} · {t2(lang, "lvlN", { n: e.level })}
                  </p>
                </div>
                {!e.isBot && !mine && <Link to="/friends" aria-label="Challenge friend" className="btn-3d btn-gold shrink-0 px-2.5 py-1 text-xs">⚔️</Link>}
                <span className="shrink-0 text-sm font-bold tabular-nums text-white/80">
                  {Number(e.score || 0).toLocaleString("en-US")}
                </span>
              </div>
            );
          })}
      </div>

      <section className="mt-6">
        <h2 className="flex items-center gap-1.5 font-heading text-xs uppercase tracking-[0.22em] text-white/70">
          <Swords className="h-3.5 w-3.5" /> {t2(lang, "challengeBot")}
        </h2>
        <p className="mt-1 text-sm text-white/70">
          {t2(lang, "challengeBotDesc")}
        </p>
        <div className="mt-2 grid gap-1.5">
          {bots.map((bot) => (
            <div
              key={bot.id}
              className="flex items-center gap-2.5 rounded-xl border border-white/10 bg-white/[0.03] px-3 py-2.5"
            >
              <span className="text-lg">{bot.emoji}</span>
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-bold text-white">{bot.nickname}</p>
                <p className="text-xs text-white/70">
                  {t2(lang, "levelPts", { a: bot.level, b: Number(bot.score).toLocaleString("en-US") })}
                </p>
              </div>
              <button
                onClick={() =>
                  navigate({ to: "/play", search: { bot: bot.nickname, nick: profile?.nickname || "" } })
                }
                className="min-h-11 shrink-0 rounded-lg border border-emerald-400/40 bg-emerald-400/10 px-3.5 py-1.5 text-xs font-bold uppercase tracking-wider text-emerald-300 active:scale-95"
              >
                {t2(lang, "challenge")}
              </button>
            </div>
          ))}
        </div>
      </section>
      <InvitePopup open={invite} onClose={() => setInvite(false)} />
    </div>
  );
}