import { useEffect, useMemo, useRef, useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { Crown, Timer } from "lucide-react";
import { useProfile } from "@/lib/ProfileContext";
import { RegisterPrompt } from "@/components/game/RegisterPrompt";
import { isRegistered } from "@/lib/discount";
import { mergeTournamentBots } from "@/lib/bots";
import { fetchHallOfFame, fetchTournament } from "@/lib/profileApi";
import { formatCountdown, isoWeekKey, msUntilReset, previousWeekKey, weekProgress } from "@/lib/week";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/_app/tournament")({
  head: () => ({ meta: [{ title: "Weekly Tournament — IMPOSSIBLE 10" }] }),
  component: TournamentPage,
});

const PRIZES = [
  { place: "1st", medal: "🥇", gems: 100, extra: "Legendary champion skin + frame", accent: "border-amber-400/50 bg-amber-400/10" },
  { place: "2nd", medal: "🥈", gems: 50, extra: "Epic skin", accent: "border-white/25 bg-white/[0.06]" },
  { place: "3rd", medal: "🥉", gems: 25, extra: "Bragging rights", accent: "border-orange-400/40 bg-orange-400/[0.08]" },
];

function TournamentPage() {
  const { profile, addCurrency, setPref } = useProfile();
  const [week, setWeek] = useState("");
  const [rows, setRows] = useState([]);
  const [hall, setHall] = useState([]);
  const [now, setNow] = useState(null);
  const [loading, setLoading] = useState(true);
  const awardedRef = useRef(false);

  useEffect(() => {
    setWeek(isoWeekKey(new Date()));
    setNow(Date.now());
    const t = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(t);
  }, []);

  useEffect(() => {
    if (!week) return;
    let alive = true;
    setLoading(true);
    Promise.all([fetchTournament(week), fetchHallOfFame()])
      .then(([scores, fame]) => {
        if (!alive) return;
        setRows(scores);
        setHall(fame);
      })
      .catch(() => {})
      .finally(() => alive && setLoading(false));
    return () => {
      alive = false;
    };
  }, [week]);

  const merged = useMemo(() => {
    if (!now) return [];
    return mergeTournamentBots(rows, weekProgress(new Date(now)));
  }, [rows, now]);

  const myIndex = profile
    ? merged.findIndex((e) => !e.isBot && e.nickname === profile.nickname)
    : -1;

  // Award last week's top-3 gems once, when the player opens the board.
  useEffect(() => {
    if (!profile || !week || awardedRef.current) return;
    awardedRef.current = true;
    const prev = previousWeekKey(new Date());
    if (profile.awarded_week === prev) return;
    (async () => {
      try {
        const prevRows = await fetchTournament(prev);
        if (!prevRows.length) return;
        const list = mergeTournamentBots(prevRows, 1);
        const rank = list.findIndex((e) => !e.isBot && e.nickname === profile.nickname);
        if (rank >= 0 && rank < 3) {
          const gems = [100, 50, 25][rank];
          await addCurrency({ gems });
          await setPref("awarded_week", prev);
        }
      } catch {
        /* offline: try again next visit */
      }
    })();
  }, [profile, week, addCurrency, setPref]);

  const countdown = now ? formatCountdown(msUntilReset(new Date(now))) : null;

  return (
    <div>
      <header className="text-center">
        <p className="text-[10px] font-bold uppercase tracking-[0.3em] text-white/35">Weekly</p>
        <h1 className="font-heading mt-1 text-3xl text-white">TOURNAMENT</h1>
        <p className="mt-1.5 text-xs text-white/45">
          Resets every Monday 00:00. Prizes are in-game gems and cosmetics only.
        </p>
      </header>

      {!isRegistered(profile) && (
        <div className="mt-4">
          <RegisterPrompt context="Register free to enter the weekly tournament and win prizes. Guests can always keep playing — the board just stays locked for you." />
        </div>
      )}

      <div className="mt-4 rounded-2xl border border-cyan-400/30 bg-cyan-400/[0.07] p-4 text-center">
        <div className="flex items-center justify-center gap-1.5 text-[10px] font-bold uppercase tracking-[0.2em] text-cyan-300">
          <Timer className="h-3.5 w-3.5" /> Reset in
        </div>
        <p className="font-heading mt-1 text-2xl tabular-nums text-white">
          {countdown ? countdown.label : "—"}
        </p>
        <p className="mt-1 text-[10px] uppercase tracking-[0.16em] text-white/35">
          Week {week || "…"}
        </p>
      </div>

      <section className="mt-4">
        <h2 className="font-heading text-xs uppercase tracking-[0.22em] text-white/45">Prize pool</h2>
        <div className="mt-2 grid gap-2">
          {PRIZES.map((p) => (
            <div key={p.place} className={cn("flex items-center gap-3 rounded-xl border p-3", p.accent)}>
              <span className="text-2xl">{p.medal}</span>
              <div className="min-w-0 flex-1">
                <p className="text-sm font-bold text-white">{p.place} place</p>
                <p className="text-[11px] text-white/45">{p.extra}</p>
              </div>
              <span className="shrink-0 text-sm font-bold text-cyan-300">{p.gems} 💎</span>
            </div>
          ))}
        </div>
      </section>

      <section className="mt-5">
        <div className="flex items-baseline justify-between">
          <h2 className="font-heading text-xs uppercase tracking-[0.22em] text-white/45">
            This week
          </h2>
          <span className="text-[10px] text-white/30">{merged.length} entries</span>
        </div>

        <div className="mt-2 grid gap-1.5">
          {loading && <p className="py-8 text-center text-xs text-white/35">Loading board…</p>}
          {!loading && merged.length === 0 && (
            <p className="py-8 text-center text-xs text-white/35">No scores yet this week. Be first.</p>
          )}
          {merged.map((e, i) => {
            const mine = !e.isBot && profile && e.nickname === profile.nickname;
            return (
              <div
                key={e.id || `${e.nickname}-${i}`}
                className={cn(
                  "flex items-center gap-2.5 rounded-xl border px-3 py-2.5",
                  mine
                    ? "border-emerald-400/60 bg-emerald-400/10"
                    : i === 0
                      ? "border-amber-400/40 bg-amber-400/[0.08]"
                      : "border-white/10 bg-white/[0.03]",
                )}
              >
                <span className="w-6 shrink-0 text-center text-[11px] font-bold text-white/40">
                  {i < 3 ? ["🥇", "🥈", "🥉"][i] : i + 1}
                </span>
                <div className="min-w-0 flex-1">
                  <p className="flex items-center gap-1.5 truncate text-sm font-bold text-white">
                    {e.emoji && <span>{e.emoji}</span>}
                    <span className="truncate">{e.nickname}</span>
                    {e.isBot && (
                      <span className="shrink-0 rounded bg-white/10 px-1 text-[8px] font-bold uppercase tracking-wider text-white/40">
                        Bot
                      </span>
                    )}
                    {mine && (
                      <span className="shrink-0 rounded bg-emerald-400/20 px-1 text-[8px] font-bold uppercase tracking-wider text-emerald-300">
                        You
                      </span>
                    )}
                  </p>
                  <p className="text-[10px] text-white/30">Level {e.level}</p>
                </div>
                <span className="shrink-0 text-sm font-bold tabular-nums text-white/80">
                  {Number(e.score || 0).toLocaleString("en-US")}
                </span>
              </div>
            );
          })}
        </div>

        <p className="mt-2 text-center text-[10px] text-white/30">
          {myIndex >= 0
            ? `You're #${myIndex + 1} this week. Scores submit automatically after every run.`
            : isRegistered(profile)
              ? "Finish a run this week to enter the board."
              : "Register free to enter — playing stays unlimited either way."}
        </p>
      </section>

      <section className="mt-6">
        <h2 className="flex items-center gap-1.5 font-heading text-xs uppercase tracking-[0.22em] text-white/45">
          <Crown className="h-3.5 w-3.5 text-amber-300" /> Hall of fame
        </h2>
        <div className="mt-2 grid gap-1.5">
          {hall.length === 0 && (
            <p className="rounded-xl border border-dashed border-white/12 py-6 text-center text-xs text-white/30">
              The first champion will be remembered here.
            </p>
          )}
          {hall.map((h) => (
            <div
              key={h.id}
              className="flex items-center gap-2.5 rounded-xl border border-white/10 bg-white/[0.03] px-3 py-2.5"
            >
              <span className="text-base">👑</span>
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-bold text-white">{h.champion}</p>
                <p className="text-[10px] text-white/30">{h.week_key} · Level {h.level || 10}</p>
              </div>
              <span className="text-xs font-bold tabular-nums text-amber-300">
                {Number(h.score || 0).toLocaleString("en-US")}
              </span>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}