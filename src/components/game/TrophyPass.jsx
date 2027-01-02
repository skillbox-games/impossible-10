import { useState } from "react";
import { Link, useNavigate } from "@tanstack/react-router";
import { toast } from "sonner";
import { useProfile } from "@/lib/ProfileContext";
import { useLang } from "@/lib/i18n";
import { PASS_TIERS } from "@/lib/economy";
import { RANKS, rankFor } from "@/lib/progression";
import { TROPHY_ROAD } from "@/lib/tournaments";
import { BOTS, botSnapshot } from "@/lib/bots";
import { cn } from "@/lib/utils";

const L = (lang, he, en) => (lang === "he" ? he : en);

/** Trophy road + ranks + Trap Pass + friend trophy comparison. */
export function TrophyPass({ compact = false }) {
  const lang = useLang();
  const navigate = useNavigate();
  const { profile, claimPassTier, claimTrophyRoad } = useProfile();
  const [busy, setBusy] = useState(false);
  if (!profile) return null;
  const trophies = profile.trophies || 0;
  const rank = rankFor(trophies);
  const rivals = BOTS.map((b) => botSnapshot(b)).sort((a, b) => b.trophies - a.trophies);
  const compare = [...rivals.map((r) => ({ nick: r.nickname, emoji: r.emoji, trophies: r.trophies, bot: true, botId: r.nickname })),
    { nick: profile.nickname, emoji: "🦊", trophies, me: true }].sort((a, b) => b.trophies - a.trophies);
  const myPlace = compare.findIndex((c) => c.me) + 1;
  const above = compare[myPlace - 2];

  const shareCompare = async () => {
    const url = `${window.location.origin}${window.location.pathname}?ref=${encodeURIComponent(profile.nickname)}#/friends`;
    const text = L(lang,
      `יש לי ${trophies} גביעים 🏆 דרגה: ${rank.he} ${rank.emoji} במשחק TRAP TOWN 10! חושב שתעבור אותי? ${url}`,
      `I have ${trophies} trophies 🏆 Rank: ${rank.en} ${rank.emoji} in TRAP TOWN 10! Think you can pass me? ${url}`);
    try {
      if (navigator.share) await navigator.share({ text, url });
      else { await navigator.clipboard.writeText(text); toast.success(L(lang, "הועתק! שלח לחבר 📋", "Copied! Send it to a friend 📋")); }
    } catch { /* user cancelled */ }
  };

  return (
    <section className="panel-dark mt-4 overflow-hidden p-4" aria-label="Trap Pass">
      <div className="flex items-center gap-3">
        <div className="grid h-16 w-16 shrink-0 place-items-center rounded-3xl border-[3px] border-white/70 text-4xl shadow-[0_5px_0_rgba(0,0,0,.4)]"
          style={{ background: `linear-gradient(160deg, ${rank.color}, #312e81)` }}>{rank.emoji}</div>
        <div className="min-w-0 flex-1">
          <p className="font-heading truncate text-xl font-extrabold text-white text-outline-sm">
            {L(lang, rank.he, rank.en)} · {L(lang, "דרגה", "Rank")} {rank.tier}
          </p>
          <p className="text-sm font-black text-amber-200">🏆 {trophies.toLocaleString("en-US")} {L(lang, "גביעים", "trophies")}
            {rank.next && <> · {rank.toNext} {L(lang, `ל${rank.next.he}`, `to ${rank.next.en}`)}</>}</p>
          <div className="mt-1.5 h-3.5 overflow-hidden rounded-full border-2 border-white/60 bg-black/50">
            <div className="h-full bg-gradient-to-r from-amber-300 via-orange-400 to-pink-500 transition-all duration-700"
              style={{ width: Math.round(rank.progress * 100) + "%" }} />
          </div>
        </div>
      </div>

      <div className="mt-3 flex gap-1 overflow-x-auto pb-1" aria-label={L(lang, "כל הדרגות", "All ranks")}>
        {RANKS.map((r) => (
          <div key={r.min} className={cn("min-w-[64px] rounded-2xl border-2 px-1 py-1.5 text-center",
            trophies >= r.min ? "border-amber-200 bg-amber-400/20" : "border-white/15 bg-black/25 opacity-60")}>
            <span className="block text-xl">{r.emoji}</span>
            <span className="block text-[10px] font-black text-white">{r.min}🏆</span>
          </div>
        ))}
      </div>

      <p className="font-heading mt-4 text-lg font-extrabold text-white text-outline-sm">🛣️ {L(lang, "דרך הגביעים", "Trophy Road")}</p>
      <div className="mt-2 flex gap-2 overflow-x-auto pb-1">
        {TROPHY_ROAD.map((r) => {
          const claimed = (profile.trophy_road_claimed || []).includes(r.at);
          const ready = trophies >= r.at && !claimed;
          return (
            <button key={r.at} disabled={!ready || busy}
              onClick={async () => { setBusy(true); const res = await claimTrophyRoad(r); setBusy(false);
                if (res?.ok) toast.success(`🎁 ${r.label}`); }}
              className={cn("min-w-[92px] rounded-2xl border-2 p-2 text-center",
                ready ? "animate-pulse border-amber-200 bg-gradient-to-b from-amber-300 to-pink-400 text-indigo-950"
                  : claimed ? "border-emerald-400/40 bg-emerald-400/10 text-white/80"
                  : "border-white/15 bg-black/25 text-white/70")}>
              <span className="block text-lg">{claimed ? "✅" : "🏆"}</span>
              <span className="block text-xs font-black">{r.at}🏆</span>
              <span className="block text-[11px] font-bold">{r.label}</span>
            </button>
          );
        })}
      </div>

      <p className="font-heading mt-4 text-lg font-extrabold text-white text-outline-sm">
        🎟️ TRAP PASS <span className="text-sm text-cyan-200">⭐ {profile.xp || 0} XP · {L(lang, "מסלול חינמי", "Free track")}</span>
      </p>
      <div className="mt-2 flex gap-2 overflow-x-auto pb-1">
        {PASS_TIERS.map((tier) => {
          const claimed = (profile.pass_claimed || []).includes(tier.tier);
          const ready = (profile.xp || 0) >= tier.xp && !claimed;
          return (
            <div key={tier.tier} className="min-w-[84px]">
              <button disabled={!ready || busy}
                onClick={async () => { setBusy(true); const r = await claimPassTier(tier.tier); setBusy(false);
                  if (r?.ok) toast.success(`🎟️ ${L(lang, "דרגה", "Tier")} ${tier.tier} 🎁`); }}
                className={cn("w-full rounded-2xl border-2 p-2 text-center",
                  ready ? "animate-pulse border-amber-200 bg-gradient-to-b from-cyan-300 to-fuchsia-500 text-indigo-950"
                    : claimed ? "border-emerald-400/40 bg-emerald-400/10 text-white/80"
                    : "border-white/15 bg-black/25 text-white/70")}>
                <span className="block text-[10px] font-black uppercase">{L(lang, "דרגה", "Tier")} {tier.tier}</span>
                <span className="block text-sm font-extrabold">{tier.coins}🪙{tier.gems ? ` +${tier.gems}💎` : ""}{tier.item ? " 🎁" : ""}</span>
                <span className="block text-[10px] font-bold">{claimed ? "✅" : ready ? L(lang, "קח!", "CLAIM!") : `${tier.xp} XP`}</span>
              </button>
              <div className="mt-1 rounded-xl border border-dashed border-fuchsia-300/40 bg-fuchsia-500/10 p-1 text-center text-[10px] font-black text-fuchsia-200">
                👑 {L(lang, "פרימיום בקרוב", "Premium soon")}
              </div>
            </div>
          );
        })}
      </div>

      {!compact && (
        <>
          <p className="font-heading mt-4 text-lg font-extrabold text-white text-outline-sm">
            ⚔️ {L(lang, "תחרות גביעים עם חברים", "Friend Trophy Race")}
          </p>
          <p className="text-sm font-bold text-white/85">
            {L(lang, `אתה מקום ${myPlace} מתוך ${compare.length}`, `You're #${myPlace} of ${compare.length}`)}
            {above && L(lang, ` · עוד ${above.trophies - trophies + 1}🏆 כדי לעבור את ${above.nick}!`,
              ` · ${above.trophies - trophies + 1}🏆 to pass ${above.nick}!`)}
          </p>
          <div className="mt-2 grid gap-1.5">
            {compare.map((c, i) => (
              <div key={c.nick} className={cn("flex items-center gap-2 rounded-xl border px-3 py-2",
                c.me ? "border-emerald-400/60 bg-emerald-400/15" : "border-white/10 bg-white/[0.03]")}>
                <span className="w-6 text-center text-sm font-black text-white/80">{i + 1}</span>
                <span>{c.emoji}</span>
                <span className="min-w-0 flex-1 truncate text-sm font-bold text-white">{c.nick}
                  {c.bot && <span className="ms-1 rounded bg-white/10 px-1 text-[10px] font-bold text-white/70">BOT</span>}
                  {c.me && <span className="ms-1 rounded bg-emerald-400/25 px-1 text-[10px] font-bold text-emerald-200">{L(lang, "אתה", "YOU")}</span>}
                </span>
                <span className="text-sm font-black text-amber-200">{rankFor(c.trophies).emoji} {c.trophies}🏆</span>
                {c.bot && (
                  <button onClick={() => navigate({ to: "/play", search: { bot: c.botId, nick: profile.nickname } })}
                    className="btn-3d btn-gold shrink-0 px-3 py-1 text-xs">⚔️</button>
                )}
              </div>
            ))}
          </div>
          <div className="mt-3 grid grid-cols-2 gap-2">
            <button onClick={shareCompare} className="btn-3d btn-pink py-2.5 text-sm">
              📣 {L(lang, "אתגר חבר בגביעים", "Challenge a friend")}
            </button>
            <Link to="/friends" className="btn-3d btn-blue py-2.5 text-center text-sm">
              ⚔️ {L(lang, "קרב 1v1", "1v1 Battle")}
            </Link>
          </div>
        </>
      )}
    </section>
  );
}
