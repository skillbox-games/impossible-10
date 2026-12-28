import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { IS_PORTAL } from "@/lib/portal";
import { motionOk } from "@/lib/a11y";
import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { toast } from "sonner";
import confetti from "canvas-confetti";
import { playTone } from "@/lib/sound";
import { useProfile } from "@/lib/ProfileContext";
import { RegisterPrompt } from "@/components/game/RegisterPrompt";
import { isRegistered } from "@/lib/discount";
import { mergeTournamentBots } from "@/lib/bots";
import { fetchTournament } from "@/lib/profileApi";
import { formatCountdown, isoWeekKey, msUntilReset, weekProgress } from "@/lib/week";
import {
  LEAGUES, TROPHY_ROAD, buildBracket, fetchEntries, joinTournament,
  leagueFor, leaveTournament, localStartedAt, myStanding, startTournament, tournamentDefs,
} from "@/lib/tournaments";
import { saveSocial } from "@/lib/social";
import { cn } from "@/lib/utils";
import { t, useLang } from "@/lib/i18n";
import { t2 } from "@/lib/i18n2";
import { t4 } from "@/lib/i18n4";

export const Route = createFileRoute("/_app/tournament")({
  head: () => ({ meta: [{ title: "Tournaments — TRAP TOWN 10" }] }),
  component: IS_PORTAL ? PortalRedirect : TournamentPage,
});

const WAIT_MS = 10 * 60 * 1000; // bots fill empty slots after this wait

// Portal build: account-backed mode (chat/1v1/tournaments) is removed.
function PortalRedirect() {
  const navigate = useNavigate();
  useEffect(() => { navigate({ to: "/" }); }, [navigate]);
  return null;
}

function TournamentPage() {
  const lang = useLang();
  const { profile, spend, addCurrency, claimTrophyRoad, claimTournamentPrize, syncAchievementsNow } = useProfile();
  const navigate = useNavigate();
  const [activeId, setActiveId] = useState("daily");
  const [entries, setEntries] = useState([]);
  const [cloud, setCloud] = useState(false);
  const [busy, setBusy] = useState(false);
  const [now, setNow] = useState(Date.now());
  // Re-derive daily/weekly keys from the clock so a page left open across
  // midnight/Monday never joins or claims yesterday's tournament.
  const defs = useMemo(() => tournamentDefs(new Date(now)), [now]);
  const def = defs.find((d) => d.id === activeId);
  const [board, setBoard] = useState([]);
  const claimRef = useRef("");

  const refresh = useCallback(async () => {
    const { entries: e, cloud: c } = await fetchEntries(def.key);
    setEntries(e); setCloud(c);
  }, [def.key]);

  useEffect(() => { refresh(); }, [refresh]);
  useEffect(() => {
    const t = window.setInterval(() => { if (!document.hidden) { setNow(Date.now()); refresh(); } }, 15000);
    return () => window.clearInterval(t);
  }, [refresh]);
  useEffect(() => {
    fetchTournament(isoWeekKey(new Date()))
      .then((rows) => setBoard(mergeTournamentBots(rows, weekProgress(new Date()))))
      .catch(() => {});
  }, []);

  const joined = !!profile && entries.some((e) => e.nickname === profile.nickname);
  const firstJoin = entries[0] ? Date.parse(entries[0].joined_at) : 0;
  const started = entries.length >= 8 || localStartedAt(def.key) > 0 ||
    (firstJoin > 0 && now - firstJoin > WAIT_MS);
  const bracket = useMemo(
    () => buildBracket(def, entries, { started }),
    [def, entries, started],
  );
  const standing = profile ? myStanding(bracket, profile.nickname) : { state: "spectator" };
  const league = leagueFor(profile?.trophies || 0);

  // Prize + trophies, claimed once per tournament when my run ends.
  useEffect(() => {
    if (!profile || !joined) return;
    if (standing.state !== "champion" && standing.state !== "eliminated") return;
    const claimKey = `${def.key}:${profile.nickname}`;
    if (claimRef.current === claimKey) return;
    if ((profile.tourney_claimed || []).includes(def.key)) return;
    claimRef.current = claimKey;
    const prize = def.prizes[Math.min(standing.placement, 5) - 1] || def.prizes[4];
    (async () => {
      const { ok, merged } = await claimTournamentPrize(def.key, prize);
      if (!ok) return;
      await syncAchievementsNow(merged);
      if (standing.state === "champion") {
        playTone("win", profile?.sound_on !== false);
        if (motionOk(profile)) confetti({ particleCount: 220, spread: 110, origin: { y: 0.35 } });
        toast.success(t2(lang, "championToast", { a: prize.coins, b: prize.gems, c: prize.trophies }));
      } else {
        toast(t2(lang, "tourneyOver", { n: standing.placement, a: prize.coins, b: prize.trophies }));
      }
    })();
  }, [profile, joined, standing.state, standing.placement, def, claimTournamentPrize, syncAchievementsNow]);

  const joinRef = useRef(false);
  const join = async () => {
    if (!profile || busy || joinRef.current || joined) return;
    joinRef.current = true;
    try { await joinInner(); } finally { joinRef.current = false; }
  };
  const joinInner = async () => {
    if (entries.length >= 8 || started) { toast.error(t2(lang, "tourneyOver", { n: 8, a: 0, b: 0 })); return; }
    setBusy(true);
    const ok = await spend({ coins: def.entry });
    if (!ok) { setBusy(false); toast.error(t2(lang, "entryCoins", { n: def.entry })); return; }
    const joinedCup = await joinTournament(def.key, profile.nickname, profile.user_id || undefined);
    if (!joinedCup?.ok) {
      // Server rejected the join (cup full/started): refund the entry
      // coins — nobody pays to spectate.
      await addCurrency({ coins: def.entry });
      await refresh();
      setBusy(false);
      toast.error(t2(lang, "tourneyOver", { n: 8, a: 0, b: 0 }));
      return;
    }
    await refresh();
    setBusy(false);
    toast.success(t2(lang, "youreInCup", { name: t2(lang, "cup_" + def.id + "_name"), emoji: def.emoji }));
  };

  const startNow = async () => {
    await startTournament(def.key, profile?.user_id || undefined);
    setNow(Date.now());
    refresh();
  };

  const leave = async () => {
    if (busy || joinRef.current || !profile) return;
    joinRef.current = true;
    setBusy(true);
    try {
      const removed = await leaveTournament(def.key, profile.nickname);
      if (removed) {
        await addCurrency({ coins: def.entry });
        toast(t2(lang, "leftCupRefund", { n: def.entry }));
      }
      await refresh();
    } finally { setBusy(false); joinRef.current = false; }
  };

  const playMatch = () => {
    if (!profile || standing.state !== "play") return;
    saveSocial({
      pendingTourney: {
        key: def.key, round: standing.round, name: def.name, nickname: profile.nickname,
        opponent: standing.opponent?.nickname || "???",
        oppIsBot: !!standing.opponent?.isBot,
      },
    });
    toast(t2(lang, "matchToast", { round: t2(lang, "round_" + standing.round), name: standing.opponent?.nickname || "???" }));
    navigate({ to: "/play", search: { nick: profile.nickname, map: 1 } }); // fair: Map 1 for both sides
  };

  const roadClaimRef = useRef(new Set());
  const claimRoad = async (rawStep) => {
    const step = TROPHY_ROAD.find((s) => s.at === rawStep?.at);
    if (!profile || !step || roadClaimRef.current.has(step.at)) return;
    if ((profile.trophies || 0) < step.at) return;
    if ((profile.trophy_road_claimed || []).includes(step.at)) return;
    roadClaimRef.current.add(step.at);
    const { ok, merged } = await claimTrophyRoad(step);
    if (!ok) return;
    await syncAchievementsNow(merged);
    toast.success(t2(lang, "trophyRoadToast", { label: step.label }));
  };

  const countdown = formatCountdown(msUntilReset(new Date(now)));
  // Invite link carries ?ref= so a friend who registers credits the
  // inviter (same referral flow as the home invite), not a bare cup link.
  const tourneyUrl = `${window.location.origin}${window.location.pathname}${profile?.nickname ? `?ref=${encodeURIComponent(profile.nickname)}` : ""}#/tournament`;
  const copyTourneyInvite = async () => {
    const text = t2(lang, "inviteTextTourney", { name: t2(lang, "cup_" + def.id + "_name"), n: def.prizes[0].coins, url: tourneyUrl });
    try { await navigator.clipboard.writeText(text); toast.success(t2(lang, "inviteTourneyCopied")); }
    catch { toast.error(t2(lang, "copyFailed")); }
  };
  const boardBots = board.filter((e) => e.isBot).length;
  const boardReal = board.length - boardBots;

  return (
    <div className="mx-auto w-full max-w-md lg:max-w-3xl">
      <header className="arena-banner relative overflow-hidden px-4 pb-5 pt-6 text-center">
        <div className="rays pointer-events-none absolute left-1/2 top-1/2 h-72 w-72 -translate-x-1/2 -translate-y-1/2 opacity-70" />
        <div className="animate-bounce-soft relative text-6xl drop-shadow-[0_8px_10px_rgba(0,0,0,.45)]">🏆</div>
        <h1 className="font-heading text-outline relative mt-1 text-4xl font-extrabold text-white">🏆 {t(lang, "tournament")}</h1>
        <p className="relative mt-1 text-sm font-bold text-white/90 text-outline-sm">
          {t2(lang, "tourneySub")}
        </p>
        <p className="relative text-xs font-semibold text-white/70">
          {t2(lang, "tourneySub2", { live: cloud ? t2(lang, "liveSuffix") : "" })}
        </p>
        <p className="relative mt-2 inline-block rounded-full border-2 border-white/70 bg-black/35 px-3 py-1 text-xs font-black text-amber-200">
          {t2(lang, "resetInfo", { x: countdown?.label || "—" })}
        </p>
      </header>

      {/* league + trophy road */}
      <section className="panel-dark mt-4 p-4">
        <div className="flex items-center gap-3">
          <span className="league-badge" style={{ background: league.grad }}>{league.emoji}</span>
          <div className="min-w-0 flex-1">
            <p className="font-heading text-lg font-extrabold leading-tight text-white text-outline-sm">
              {t2(lang, "leagueLine", { name: t2(lang, "league_" + league.id), n: profile?.trophies || 0 })}
            </p>
            <div className="mt-1.5 h-4 overflow-hidden rounded-full border-2 border-white/70 bg-black/40">
              <div className="h-full rounded-full transition-all duration-700"
                style={{ width: `${Math.round(league.progress * 100)}%`, background: league.grad }} />
            </div>
            <p className="mt-1 text-xs font-bold text-white/70">
              {league.next ? t2(lang, "toNextLeague", { n: league.next.min - (profile?.trophies || 0), name: t2(lang, "league_" + league.next.id), emoji: league.next.emoji }) : t2(lang, "topLeague")}
            </p>
          </div>
        </div>
        <div className="mt-3 flex gap-1.5 overflow-x-auto pb-1 no-scrollbar" aria-label={t2(lang, "trophyRoad")}>
          {TROPHY_ROAD.map((s) => {
            const claimed = (profile?.trophy_road_claimed || []).includes(s.at);
            const ready = (profile?.trophies || 0) >= s.at && !claimed;
            return (
              <button key={s.at} onClick={() => claimRoad(s)} disabled={!ready}
                className={cn("min-h-11 shrink-0 rounded-2xl border-[2.5px] px-3 py-2 text-center text-xs font-black",
                  claimed ? "border-white/25 bg-white/10 text-white/70"
                    : ready ? "animate-wiggle border-amber-200 bg-amber-400 text-amber-950 shadow-[0_4px_0_#92400e]"
                    : "border-white/40 bg-indigo-950/60 text-white/75")}>
                {claimed ? "✅" : "🏆"} {s.at}<br />{s.label}
              </button>
            );
          })}
        </div>
        <div className="mt-2 flex justify-center gap-2">
          {LEAGUES.map((l) => (
            <span key={l.id} title={t2(lang, "trophiesTitle", { name: t2(lang, "league_" + l.id), n: l.min })}
              className={cn("grid h-9 w-9 place-items-center rounded-full border-2 text-base",
                l.id === league.id ? "border-amber-200 ring-2 ring-amber-300" : "border-white/40 opacity-60")}
              style={{ background: l.grad }}>{l.emoji}</span>
          ))}
        </div>
      </section>

      {!isRegistered(profile) && (
        <div className="mt-4">
          <RegisterPrompt context={t2(lang, "registerTourneyContext")} />
        </div>
      )}

      {/* tournament picker */}
      <div className="mt-4 grid grid-cols-2 gap-3" role="tablist" aria-label={t2(lang, "chooseTournament")}>
        {defs.map((d) => (
          <button key={d.id} role="tab" aria-selected={activeId === d.id} onClick={() => setActiveId(d.id)}
            className={cn("tourney-card p-3 text-left", activeId === d.id && "tourney-card-active")}>
            <span className="text-3xl">{d.emoji}</span>
            <span className="font-heading block text-base font-extrabold leading-tight text-white text-outline-sm">{t2(lang, "cup_" + d.id + "_name")}</span>
            <span className="block text-xs font-bold text-amber-200">{t2(lang, "entryWin", { a: d.entry, b: d.prizes[0].coins, c: d.prizes[0].gems })}</span>
          </button>
        ))}
      </div>

      <section className="panel-dark mt-3 p-4">
        <div className="flex items-center justify-between gap-2">
          <h2 className="font-heading text-xl font-extrabold text-white text-outline-sm">{def.emoji} {t2(lang, "cup_" + def.id + "_name")}</h2>
          <span className="rounded-full border-2 border-white/60 bg-black/35 px-2.5 py-0.5 text-xs font-black text-white">
            {t2(lang, "realPlayers", { n: bracket.realCount })}
          </span>
        </div>
        <p className="mt-0.5 text-sm font-semibold text-white/75">{t2(lang, "cup_" + def.id + "_tag")}</p>

        <div className="mt-3 grid grid-cols-4 gap-1.5 text-center">
          {["🥇", "🥈", "🥉", t2(lang, "fourth")].map((m, i) => (
            <div key={m} className="rounded-2xl border-2 border-white/35 bg-black/30 px-1 py-2">
              <p className="text-lg leading-none">{m}</p>
              <p className="mt-1 text-xs font-black text-amber-200">{def.prizes[i].coins} 🪙</p>
              <p className="text-[11px] font-bold text-cyan-200">+{def.prizes[i].gems} 💎 · {def.prizes[i].trophies} 🏆</p>
            </div>
          ))}
        </div>

        <button onClick={copyTourneyInvite} className="btn-3d btn-blue mt-3 w-full py-2.5 text-base">{t2(lang, "inviteReal")}</button>
        <p className="mt-1.5 text-center text-xs font-bold text-white/70">{t4(lang, "tourney_inviteHint", { n: def.entry })}</p>
        {!started && entries.length === 0 && (
          <div className="mt-3 rounded-2xl border-2 border-dashed border-cyan-300/60 bg-cyan-400/10 px-4 py-4 text-center" role="status">
            <p className="text-sm font-bold leading-snug text-white">🏆 {t4(lang, "tourney_emptyHint")}</p>
            <button onClick={copyTourneyInvite} className="btn-3d btn-pink mt-3 px-6 py-2.5">{t4(lang, "social_inviteCta")}</button>
          </div>
        )}
        {!profile && <p className="mt-4 text-center font-bold text-white/80">{t2(lang, "pickNickname")}</p>}
        {profile && !joined && (
          <button onClick={join} disabled={busy} className="btn-3d btn-gold mt-4 h-14 w-full text-xl">
            {busy ? t2(lang, "joining") : t2(lang, "enterFor", { n: def.entry })}
          </button>
        )}
        {profile && joined && !started && (
          <div className="mt-4 text-center">
            <p className="font-heading animate-pulse text-lg font-extrabold text-white text-outline-sm">
              {t2(lang, "waitingPlayers", { n: bracket.realCount })}
            </p>
            <p className="text-sm font-semibold text-white/70">{t2(lang, "bracketStarts")}</p>
            {bracket.realCount < 8 && (
              <button onClick={copyTourneyInvite} className="btn-3d btn-blue mt-3 px-6 py-2.5">{t4(lang, "social_inviteCta")}</button>
            )}
            <div className="mt-3 flex flex-wrap justify-center gap-2">
              <button onClick={startNow} className="btn-3d btn-pink px-8 py-3 text-lg">{t2(lang, "startNow")}</button>
              <button disabled={busy} onClick={leave} className="btn-3d btn-blue px-6 py-3">{t2(lang, "leaveRefund")}</button>
            </div>
          </div>
        )}
        {profile && joined && started && standing.state === "spectator" && (
          <div className="mt-4 text-center">
            <button disabled={busy} onClick={leave} className="btn-3d btn-blue px-6 py-3">{t2(lang, "leaveRefund")}</button>
          </div>
        )}
        {standing.state === "play" && (
          <button onClick={playMatch} className="btn-3d btn-green animate-play mt-4 h-16 w-full text-2xl">
            {t2(lang, "playVs", { round: t2(lang, "round_" + standing.round).toUpperCase(), name: standing.opponent?.nickname })}
            {standing.opponent?.isBot ? " (BOT)" : ""}
          </button>
        )}
        {standing.state === "waiting-opponent" && (
          <p className="mt-4 text-center font-heading text-lg font-extrabold text-amber-200 text-outline-sm">
            {t2(lang, "scoredWaiting", { score: standing.myScore, name: standing.opponent?.nickname })}
          </p>
        )}
        {standing.state === "champion" && (
          <div className="mt-4 text-center">
            <p className="font-heading text-2xl font-extrabold text-amber-300 text-outline">{t2(lang, "championYou")}</p>
            <button onClick={async () => {
                const text = t2(lang, "championShareText", { name: t2(lang, "cup_" + def.id + "_name"), url: tourneyUrl });
                try {
                  if (navigator.share) await navigator.share({ title: t2(lang, "championShareTitle"), text });
                  else { await navigator.clipboard.writeText(text); toast.success(t2(lang, "championPostCopied")); }
                } catch { /* user cancelled */ }
              }} className="btn-3d btn-gold mt-3 px-8 py-3 text-lg">{t2(lang, "shareWin")}</button>
          </div>
        )}
        {standing.state === "eliminated" && (
          <p className="mt-4 text-center font-heading text-lg font-extrabold text-white text-outline-sm">
            {t2(lang, "knockedOut", { round: t2(lang, "round_" + standing.round), n: standing.placement })}
          </p>
        )}

        {/* bracket */}
        {started && (
          <div className="mt-5 space-y-4">
            {["qf", "sf", "f"].map((round) => (
              <div key={round}>
                <h3 className="font-heading text-center text-sm font-extrabold uppercase tracking-widest text-amber-200 text-outline-sm">
                  {round === "f" ? "🏆 " + t2(lang, "round_f") : t2(lang, "round_" + round + "_plural")}
                </h3>
                <div className={cn("mt-2 grid gap-2", round === "qf" ? "sm:grid-cols-2" : round === "sf" ? "sm:grid-cols-2" : "mx-auto max-w-sm")}>
                  {bracket.rounds[round].map((m, i) => (
                    <MatchCard key={i} m={m} me={profile?.nickname} />
                  ))}
                </div>
              </div>
            ))}
            {bracket.champion && (
              <p className="text-center font-heading text-xl font-extrabold text-amber-300 text-outline-sm">
                {t2(lang, "championLine", { name: bracket.champion.nickname })}{bracket.champion.isBot ? " (BOT)" : ""}
              </p>
            )}
          </div>
        )}
        {!started && entries.length > 0 && (
          <div className="mt-4 flex flex-wrap justify-center gap-1.5">
            {entries.map((e) => (
              <span key={e.nickname} className="rounded-full border-2 border-white/50 bg-indigo-950/60 px-2.5 py-1 text-xs font-black text-white">
                🦊 {e.nickname}{e.nickname === profile?.nickname ? " " + t2(lang, "youParen") : ""}
              </span>
            ))}
          </div>
        )}
      </section>

      {(profile?.tourney_claimed || []).length > 0 && (
        <section className="panel-dark mt-4 p-4" aria-label={t2(lang, "tourneyHistory")}>
          <h2 className="font-heading text-lg font-extrabold text-white text-outline-sm">{t2(lang, "myCups")}</h2>
          <div className="mt-2 flex flex-wrap gap-1.5">
            {[...(profile.tourney_claimed || [])].slice(-12).reverse().map((k) => (
              <span key={k} className="rounded-full border-2 border-amber-300/60 bg-amber-400/15 px-2.5 py-1 text-xs font-black text-amber-200">
                {k.startsWith("weekly") ? "🏆" : "⚡"} {k}
              </span>
            ))}
          </div>
        </section>
      )}

      {/* weekly score board */}
      <section className="panel-dark mt-4 p-4">
        <div className="flex items-center justify-between">
          <h2 className="font-heading text-lg font-extrabold text-white text-outline-sm">{t2(lang, "weeklyBoard")}</h2>
          <span className="text-xs font-black text-cyan-200">{t2(lang, "resetsIn", { x: countdown?.label || "—" })}</span>
        </div>
        {board.length > 0 && (
          <p className="mt-1 text-xs font-black text-white/80" role="status">
            {t4(lang, "social_realBots", { real: boardReal, bots: boardBots })}
          </p>
        )}
        {board.length > 0 && boardReal === 0 && (
          <div className="mt-2 rounded-2xl border-2 border-dashed border-cyan-300/60 bg-cyan-400/10 px-4 py-4 text-center" role="status">
            <p className="text-sm font-bold leading-snug text-white">{t4(lang, "social_noReal")}</p>
            <button onClick={copyTourneyInvite} className="btn-3d btn-pink mt-3 px-6 py-2.5">{t4(lang, "social_inviteCta")}</button>
          </div>
        )}
        <div className="mt-2 space-y-1.5">
          {board.slice(0, 8).map((e, i) => (
            <div key={e.id || i} className={cn("flex items-center gap-2 rounded-2xl border-2 px-3 py-2",
              profile && e.nickname === profile.nickname && !e.isBot
                ? "border-emerald-300 bg-emerald-400/20" : "border-white/25 bg-black/25")}>
              <span className="w-7 text-center font-black text-white">{i < 3 ? ["🥇", "🥈", "🥉"][i] : i + 1}</span>
              <span className="min-w-0 flex-1 truncate font-bold text-white">
                {e.emoji || "🦊"} {e.nickname}
                {e.isBot && <span className="ml-1 rounded bg-white/20 px-1 text-[9px] font-black uppercase">{t2(lang, "bot")}</span>}
              </span>
              <span className="font-black tabular-nums text-amber-200">{Number(e.score || 0).toLocaleString("en-US")}</span>
            </div>
          ))}
          {board.length === 0 && <p role="status" className="rounded-2xl border-2 border-dashed border-white/30 bg-white/[0.04] px-4 py-6 text-center font-bold text-white/90">🏆 {t2(lang, "noScores")}</p>}
        </div>
      </section>
    </div>
  );
}

function MatchCard({ m, me }) {
  const lang = useLang();
  const row = (p, score) => {
    const isMe = p && p.nickname === me;
    const won = m.winner && p && m.winner.nickname === p.nickname;
    const lost = m.winner && p && m.winner.nickname !== p.nickname;
    return (
      <div className={cn("flex items-center gap-2 rounded-xl px-2.5 py-2",
        won ? "bg-amber-400/25 ring-2 ring-amber-300" : isMe ? "bg-emerald-400/20" : "bg-black/25",
        lost && "opacity-45")}>
        <span className="text-lg leading-none">{p ? (p.emoji || "🦊") : "❓"}</span>
        <span className="min-w-0 flex-1 truncate text-sm font-black text-white">
          {p ? p.nickname : t2(lang, "waitingEllipsis")}
          {p?.isBot && <span className="ml-1 rounded bg-white/25 px-1 text-[9px] font-black uppercase">{t2(lang, "bot")}</span>}
          {isMe && <span className="ml-1 rounded bg-emerald-400 px-1 text-[9px] font-black uppercase text-emerald-950">{t2(lang, "you")}</span>}
        </span>
        <span className="font-black tabular-nums text-amber-200">{score == null ? "—" : score.toLocaleString("en-US")}</span>
        {won && <span>👑</span>}
      </div>
    );
  };
  return (
    <div className="bracket-match space-y-1.5 p-2">
      {row(m.a, m.scoreA)}
      <p className="text-center text-[10px] font-black uppercase tracking-widest text-white/75">{t2(lang, "vs")}</p>
      {row(m.b, m.scoreB)}
    </div>
  );
}
