import { useEffect, useRef, useState } from "react";
import { IS_PORTAL } from "@/lib/portal";
import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { toast } from "sonner";
import { TrophyPass } from "@/components/game/TrophyPass";
import { CardsSection } from "@/components/game/BattleCards";
import { useProfile } from "@/lib/ProfileContext";
import { challengeLink, cloudInsert, fetchGroupMessages, groupLink, lookupGroup, loadSocial, makeCode, saveSocial, hasPlayedChallenge, markChallengePlayed } from "@/lib/social";
import { acceptQueue, claimChallenge, fetchQueue, joinQueue, leaveQueue, verifyChallenge, fetchChallengeStatus } from "@/lib/tournaments";
import { VerifiedBadge, useVerifiedNicks } from "@/components/game/VerifiedNick";
import { isoWeekKey } from "@/lib/week";
import { cn } from "@/lib/utils";
import { useLang } from "@/lib/i18n";
import { t2 } from "@/lib/i18n2";
import { t4 } from "@/lib/i18n4";
import { censorChatText, normalizeNick, stripBidiControls } from "@/lib/gameLogic";

export const Route = createFileRoute("/_app/friends")({
  head: () => ({ meta: [{ title: "Friends & Groups — TRAP TOWN 10" }] }),
  component: IS_PORTAL ? PortalRedirect : FriendsPage,
});

const STAKES = [50, 100, 250, 500];

// Portal build: account-backed mode (chat/1v1/tournaments) is removed.
function PortalRedirect() {
  const navigate = useNavigate();
  useEffect(() => { navigate({ to: "/" }); }, [navigate]);
  return null;
}

function FriendsPage() {
  const lang = useLang();
  const { profile, spend, addCurrency, setPref } = useProfile();
  const navigate = useNavigate();
  const [stake, setStake] = useState(100);
  const [social, setSocial] = useState({});
  const [joinCode, setJoinCode] = useState("");
  const [groupName, setGroupName] = useState("");
  const [incoming, setIncoming] = useState(null);
  const [queue, setQueue] = useState(null); // null = cloud unavailable
  const [myQueue, setMyQueue] = useState(() => loadSocial().myQueue || null);
  const [queueBusy, setQueueBusy] = useState(false);
  const [challengeBusy, setChallengeBusy] = useState(false);
  const [groupBusy, setGroupBusy] = useState(false);
  const busyRef = useRef(false); // synchronous double-click guard (state lags a render)
  const [chatText, setChatText] = useState("");
  const [chatMsgs, setChatMsgs] = useState(() => (loadSocial().groupChat || [])
    .filter((m) => typeof m?.nickname === "string" && typeof m?.body === "string")
    .map((m) => ({ nickname: normalizeNick(m.nickname), body: censorChatText(m.body) })));

  useEffect(() => {
    setSocial(loadSocial());
    const q = new URLSearchParams(window.location.hash.split("?")[1] || "");
    if (q.get("ch")) { const code=q.get("ch"); verifyChallenge(code).then(v=>{ if(v?.ok && v.ch) setIncoming(v.ch); else if(v?.ch) setIncoming({...v.ch, dead:true}); }); }
    if (q.get("group")) setJoinCode(q.get("group"));
  }, []);

  useEffect(() => {
    const code = loadSocial().group?.code;
    if (!code) return;
    fetchGroupMessages(code).then((rows) => {
      if (rows?.length) setChatMsgs(rows.slice(-50)
        .filter((r) => typeof r?.nickname === "string" && typeof r?.body === "string")
        .map((r) => ({ nickname: normalizeNick(r.nickname), body: censorChatText(r.body) })));
    }).catch(() => {});
  }, []);

  const verifiedNicks = useVerifiedNicks([
    incoming?.from,
    ...(queue || []).map((c) => c.from),
    ...(social.group?.members || []).map((m) => m.nickname),
    ...chatMsgs.map((m) => m.nickname),
  ]);
  const isVerified = (nick) => Boolean(nick && verifiedNicks.has(nick.toLowerCase()));

  const refreshQueue = async () => { if (profile) setQueue(await fetchQueue(profile.nickname)); };
  useEffect(() => {
    refreshQueue();
    const t = window.setInterval(() => { if (!document.hidden) refreshQueue(); }, 12000);
    return () => window.clearInterval(t);
  }, [profile?.nickname]);

  useEffect(() => { // creator payout claim + stuck queue recovery
    if (!profile?.nickname) return;
    (async () => {
      const soc = loadSocial();
      let claimed = Array.isArray(soc.creatorClaimed) ? [...soc.creatorClaimed] : [];
      const mine = [...(soc.myChallenges||[]), ...(soc.myQueue?[soc.myQueue]:[])];
      const seenCodes = new Set();
      for (const ch of mine) {
        if (!ch?.code || seenCodes.has(ch.code) || claimed.includes(ch.code)) continue;
        seenCodes.add(ch.code);
        const st = await fetchChallengeStatus(ch.code);
        if (!st) continue;
        if (st.status === "played" && (st.winner||"").toLowerCase() === profile.nickname.toLowerCase()) {
          const pot = Math.min(500, Math.max(0, Math.floor(Number(st.stake)||ch.stake||0))) * 2;
          // Mark claimed BEFORE paying, accumulating across the loop:
          // the old code paid first and overwrote creatorClaimed from a
          // stale snapshot each iteration, so two wins claimed in one
          // visit left the first code unmarked and it paid again on the
          // next visit (and a reload between pay and mark double-paid).
          claimed = [...claimed, ch.code].slice(-100);
          saveSocial({ creatorClaimed: claimed });
          if (pot > 0) { await addCurrency({ coins: pot }); toast.success(`🏆 +${pot} 🪙`); }
        }
        if (soc.myQueue?.code === ch.code && ["matched","claimed","played"].includes(st.status)) {
          if (st.status === "played") { setMyQueue(null); saveSocial({ myQueue: null }); }
        }
      }
    })().catch(()=>{});
  }, [profile?.nickname]);
  const enterQueue = async () => {
    if (!profile || queueBusy || busyRef.current || myQueue) return;
    busyRef.current = true;
    try { await enterQueueInner(); } finally { busyRef.current = false; }
  };
  const enterQueueInner = async () => {
    const lastQ = Number(loadSocial().lastQueueAt || 0);
    if (Date.now() - lastQ < 30000) { toast.error(t2(lang, "slowDown")); return; }
    saveSocial({ lastQueueAt: Date.now() });
    setQueueBusy(true);
    const ok = await spend({ coins: stake });
    if (!ok) { setQueueBusy(false); toast.error(t2(lang, "notEnoughCoins")); return; }
    const code = makeCode("Q");
    const target = Math.max(300, profile.best_score || 0);
    const joinedQ = await joinQueue(code, profile.nickname, stake, target, profile.user_id);
    setQueueBusy(false);
    if (!joinedQ) { await addCurrency({ coins: stake }); toast.error(t2(lang, "matchmakingRegister")); return; }
    const mine = { code, stake, target };
    setMyQueue(mine); saveSocial({ myQueue: mine });
    toast.success(t2(lang, "inQueueToast"));
    refreshQueue();
  };
  const exitQueue = async () => {
    if (!myQueue || busyRef.current) return;
    busyRef.current = true;
    try { await exitQueueInner(); } finally { busyRef.current = false; }
  };
  const exitQueueInner = async () => {
    // Refund ONLY if the queue row was really deleted. If someone already
    // matched, the stake is in play — refunding would mint coins.
    const deleted = await leaveQueue(myQueue.code);
    if (!deleted) { toast.error(t2(lang, "alreadyMatched")); refreshQueue(); return; }
    await addCurrency({ coins: Math.max(0, Math.min(500, Math.floor(Number(myQueue.stake) || 0))) });
    setMyQueue(null); saveSocial({ myQueue: null });
    toast(t2(lang, "leftQueueRefund"));
  };
  const acceptQueued = async (ch) => {
    if (!profile || queueBusy || busyRef.current) return;
    ch = { ...ch, stake: Math.max(0, Math.min(500, Math.floor(Number(ch.stake) || 0))),
      target: Math.max(0, Math.min(20000, Math.floor(Number(ch.target) || 0))) };
    if (!ch.stake || typeof ch.code !== "string") return;
    busyRef.current = true;
    try { await acceptQueuedInner(ch); } finally { busyRef.current = false; }
  };
  const acceptQueuedInner = async (ch) => {
    if (hasPlayedChallenge(ch.code)) { toast.error(t2(lang, "challengePlayed")); refreshQueue(); return; }
    if ((ch.from || "").toLowerCase() === profile.nickname.toLowerCase()) { toast.error(t2(lang, "ownChallenge")); return; }
    setQueueBusy(true);
    const ok = await spend({ coins: ch.stake });
    if (!ok) { setQueueBusy(false); toast.error(t2(lang, "needCoins", { n: ch.stake })); return; }
    const won = await acceptQueue(ch.code, profile.nickname, profile.user_id);
    setQueueBusy(false);
    if (!won) { await addCurrency({ coins: ch.stake }); toast.error(t2(lang, "tooLate")); refreshQueue(); return; }
    markChallengePlayed(ch.code); // single-use: burned at accept, quit or not
    saveSocial({ pendingChallenge: { code: ch.code, from: ch.from, stake: ch.stake, target: ch.target, acceptor: profile.nickname, verified: true } });
    toast.success(t2(lang, "matchedVs", { name: ch.from, a: ch.target, b: ch.stake * 2 }));
    navigate({ to: "/play", search: { nick: profile.nickname, map: 1 } }); // fair: Map 1 for both sides
  };

  const copy = async (text, msg) => {
    try { await navigator.clipboard.writeText(text); toast.success(msg); }
    catch { toast.error(t2(lang, "copyFailedLong")); }
  };

  const createChallenge = async () => {
    if (!profile || challengeBusy || busyRef.current) return;
    busyRef.current = true;
    try { await createChallengeInner(); } finally { busyRef.current = false; }
  };
  const createChallengeInner = async () => {
    setChallengeBusy(true);
    const target = Math.max(300, profile.best_score || 0);
    const ok = await spend({ coins: stake });
    if (!ok) { setChallengeBusy(false); toast.error(t2(lang, "notEnoughCoins")); return; }
    const ch = { code: makeCode("VS"), from: profile.nickname, stake, target, at: Date.now() };
    // The cloud row is what makes the code single-use and binds it to this
    // account. If it cannot be created (guest / RLS), refund — never hand
    // out an unverifiable, replayable link for a paid stake.
    const inserted = await cloudInsert("challenges",
      { code: ch.code, from_nick: ch.from, from_user_id: profile.user_id || null, stake, target, status: "open" },
      { code: ch.code, from_nick: ch.from, stake, target, status: "open" });
    setChallengeBusy(false);
    if (!inserted) {
      await addCurrency({ coins: stake });
      toast.error(t2(lang, profile.user_id ? "challengeCreateFail" : "challengeNeedRegister"));
      return;
    }
    const next = saveSocial({ myChallenges: [ch, ...(social.myChallenges || [])].slice(0, 10) });
    setSocial(next);
    copy(t2(lang, "challengeText", { a: target, b: stake * 2, url: challengeLink(ch) }), t2(lang, "challengeCopied"));
  };

  const acceptChallenge = async (ch) => {
    if (!profile || challengeBusy || busyRef.current) return;
    busyRef.current = true;
    try { await acceptChallengeInner(ch); } finally { busyRef.current = false; }
  };
  const acceptChallengeInner = async (ch) => {
    // Single-use, device layer: a code accepted/played here is dead here.
    if (hasPlayedChallenge(ch.code)) { toast.error(t2(lang, "challengePlayed")); return; }
    setChallengeBusy(true);
    try {
      // Never trust stake/target/from from the URL — verify against the
      // cloud row, which must still be OPEN (not claimed/played/expired).
      const v = await verifyChallenge(ch.code);
      if (v.ok === false) {
        toast.error(v.reason === "played" ? t2(lang, "challengePlayed")
          : v.reason === "expired" ? t2(lang, "challengeExpired")
          : t2(lang, "challengeNotReal"));
        return;
      }
      // Fail closed: an unverifiable challenge (offline / RPC error) must
      // not mint a pot from URL parameters — fabricated links farmed coins.
      if (v.ok !== true) { toast.error(t2(lang, "challengeNotReal")); return; }
      const verified = true;
      ch = v.ch;
      if ((ch.from || "").toLowerCase() === profile.nickname.toLowerCase()) { toast.error(t2(lang, "ownChallenge")); return; }
      const ok = await spend({ coins: ch.stake });
      if (!ok) { toast.error(t2(lang, "needCoinsAccept", { n: ch.stake })); return; }
      if (verified) {
        // Atomic open -> claimed bound to this account. Losing the race
        // (already claimed/played by anyone) refunds the stake.
        const claimed = await claimChallenge(ch.code, profile.nickname, profile.user_id);
        if (!claimed) {
          await addCurrency({ coins: ch.stake }); // not burned: may be network/auth, retry allowed
          toast.error(t2(lang, "challengePlayed"));
          return;
        }
      }
      markChallengePlayed(ch.code); // burned at accept: quit/reload cannot replay
      saveSocial({ pendingChallenge: { ...ch, acceptor: profile.nickname, verified } });
      toast.success(t2(lang, "battleOn", { a: ch.target, b: ch.stake * 2 }));
      navigate({ to: "/play", search: { nick: profile.nickname, map: 1 } }); // fair: Map 1 for both sides
    } finally { setChallengeBusy(false); }
  };

  const createGroup = async () => {
    if (!profile || busyRef.current) return;
    const name = normalizeNick(groupName).slice(0, 24);
    if (name.length < 2) { toast.error(t2(lang, "pickGroupName")); return; }
    if (!profile.user_id) { toast.error(t4(lang, "group_needRegister")); return; }
    busyRef.current = true;
    setGroupBusy(true);
    try {
      const group = { code: makeCode("GRP"), name, emoji: "🏰", owner: profile.nickname,
        members: [{ nickname: profile.nickname, score: profile.best_score || 0, donated: 0 }] };
      const inserted = await cloudInsert("groups",
        { code: group.code, name: group.name, emoji: group.emoji, owner: group.owner, owner_user_id: profile.user_id },
        { code: group.code, name: group.name, emoji: group.emoji, owner: group.owner });
      if (!inserted) { toast.error(t4(lang, "group_needRegister")); return; }
      await cloudInsert("group_members",
        { group_code: group.code, nickname: profile.nickname, user_id: profile.user_id, score: profile.best_score || 0 },
        { group_code: group.code, nickname: profile.nickname, score: profile.best_score || 0 });
      setSocial(saveSocial({ group }));
      await setPref("group_code", group.code);
      copy(t2(lang, "groupInviteText", { name: group.name, url: groupLink(group, profile.nickname) }), t2(lang, "groupCreatedCopied"));
    } finally { setGroupBusy(false); busyRef.current = false; }
  };

  const joinGroup = async () => {
    if (!profile || !joinCode.trim() || busyRef.current) return;
    const code = joinCode.trim().toUpperCase();
    if (!/^GRP-[ABCDEFGHJKMNPQRSTUVWXYZ23456789]{8}$/.test(code)) {
      toast.error(t4(lang, "group_notFound")); return;
    }
    if (!profile.user_id) { toast.error(t4(lang, "group_needRegister")); return; }
    busyRef.current = true;
    setGroupBusy(true);
    try {
      // A made-up code must not grant group benefits (Team Banner coin
      // multiplier, team box): the group has to exist in the cloud.
      const found = social.group?.code === code
        ? { code, name: social.group.name, emoji: social.group.emoji }
        : await lookupGroup(code);
      if (!found) { toast.error(t4(lang, "group_notFound")); return; }
      const group = social.group?.code === code ? social.group
        : { code, name: found.name || t2(lang, "friendGroup"), emoji: found.emoji || "🏰",
            members: [{ nickname: profile.nickname, score: profile.best_score || 0, donated: 0 }] };
      if (!group.members.some((m) => m.nickname === profile.nickname))
        group.members.push({ nickname: profile.nickname, score: profile.best_score || 0, donated: 0 });
      await cloudInsert("group_members",
        { group_code: code, nickname: profile.nickname, user_id: profile.user_id, score: profile.best_score || 0 },
        { group_code: code, nickname: profile.nickname, score: profile.best_score || 0 });
      setSocial(saveSocial({ group }));
      await setPref("group_code", code);
      toast.success(t2(lang, "welcomeGroup"));
    } finally { setGroupBusy(false); busyRef.current = false; }
  };

  const donate = async (amount) => {
    if (!profile || !social.group || groupBusy || busyRef.current) return;
    busyRef.current = true;
    setGroupBusy(true);
    try {
      const ok = await spend({ coins: amount });
      if (!ok) { toast.error(t2(lang, "notEnoughCoins")); return; }
      const week = isoWeekKey(new Date());
      const donatedBefore = (social.group.members || [])
        .reduce((sum, m) => sum + (m.donated || 0), 0);
      // Team Box progress counts THIS week's donations only: anchor the
      // lifetime total the first time someone donates in a new week.
      const teamBox = social.group.teamBox?.week === week
        ? social.group.teamBox
        : { week, base: donatedBefore };
      const members = (social.group.members || []).some((m) => m.nickname === profile.nickname)
        ? social.group.members
        : [...(social.group.members || []), { nickname: profile.nickname, score: profile.best_score || 0, donated: 0 }];
      const group = { ...social.group, bank: (social.group.bank || 0) + amount, teamBox,
        members: members.map((m) => m.nickname === profile.nickname ? { ...m, donated: (m.donated || 0) + amount } : m) };
      setSocial(saveSocial({ group }));
      toast.success(t2(lang, "donatedToast", { n: amount }));
    } finally { setGroupBusy(false); busyRef.current = false; }
  };

  const claimBank = async () => {
    const bank = Math.max(0, Math.min(100000, Math.floor(Number(social.group?.bank) || 0)));
    if (!bank || groupBusy || busyRef.current) { if (!bank) toast(t2(lang, "bankEmpty")); return; }
    busyRef.current = true;
    setGroupBusy(true);
    try {
      // Zero the bank first so a double-tap can never pay it out twice.
      setSocial(saveSocial({ group: { ...social.group, bank: 0 } }));
      await addCurrency({ coins: bank });
      toast.success(t2(lang, "bankClaimed", { n: bank }));
    } finally { setGroupBusy(false); busyRef.current = false; }
  };

  const group = social.group;
  const members = [...(group?.members || [])].sort((a, b) => (b.score || 0) - (a.score || 0));

  return (
    <div className="mx-auto w-full max-w-md px-4 pb-24 pt-4 sm:max-w-xl lg:max-w-2xl">
      <h1 className="font-heading text-outline text-center text-4xl font-extrabold text-white">{t2(lang, "battleArena")}</h1>
      <p className="mt-1 text-center text-sm text-white/75">{t2(lang, "battleSub")}</p>

      <TrophyPass compact />
      {incoming && (
        <section className="mt-5 rounded-3xl border-2 border-rose-400/60 bg-rose-400/10 p-4 text-center">
          <p className="flex items-center justify-center gap-1.5 text-lg font-black text-white">{t2(lang, "challengesYou", { name: incoming.from })}<VerifiedBadge show={isVerified(incoming.from)} /></p>
          <p className="text-sm text-white/80">{t2(lang, "beatPayWin", { a: incoming.target, b: incoming.stake, c: incoming.stake * 2 })}</p>
          <button onClick={() => acceptChallenge(incoming)}
            className="mt-3 w-full rounded-2xl bg-rose-600 py-3 text-lg font-black text-white active:scale-95">{t2(lang, "acceptPlay")}</button>
        </section>
      )}

      <section className="arena-banner mt-5 p-4">
        <h2 className="font-heading relative text-2xl font-extrabold text-white text-outline-sm">{t2(lang, "vsRealTitle")}</h2>
        <p className="relative mt-1 text-sm font-semibold text-white/85">
          {t2(lang, "queueDesc")}
        </p>
        <div className="relative mt-3 flex gap-2">
          {STAKES.map((s) => (
            <button key={s} onClick={() => setStake(s)} aria-pressed={stake === s}
              className={cn("min-h-11 flex-1 rounded-2xl border-[2.5px] py-2 font-black active:scale-95",
                stake === s ? "border-amber-200 bg-amber-400 text-amber-950" : "border-white/50 bg-black/30 text-white")}>{s} 🪙</button>
          ))}
        </div>
        {myQueue ? (
          <div className="relative mt-3 text-center">
            <p className="font-heading animate-pulse text-lg font-extrabold text-amber-200 text-outline-sm">
              {t2(lang, "inQueue", { n: myQueue.stake })}
            </p>
            <button onClick={exitQueue} className="btn-3d btn-pink mt-2 px-6 py-2.5">{t2(lang, "leaveRefund")}</button>
          </div>
        ) : (
          <button onClick={enterQueue} disabled={queueBusy || !profile} className="btn-3d btn-green relative mt-3 h-14 w-full text-xl">
            {t2(lang, "findMatch", { n: stake })}
          </button>
        )}
        <div className="relative mt-3 space-y-1.5">
          {queue === null && <p className="text-center text-sm font-bold text-white/70">{t2(lang, "registerMatchmaking")}</p>}
          {queue?.length === 0 && (
            <div className="text-center" role="status">
              <p className="text-sm font-bold text-white/70">{t2(lang, "nobodyWaiting")}</p>
              <button disabled={!profile} onClick={() => copy(`${window.location.origin}${window.location.pathname}${profile?.nickname ? `?ref=${encodeURIComponent(profile.nickname)}` : ""}#/friends`, t2(lang, "inviteCopied"))}
                className="btn-3d btn-pink mt-2 px-6 py-2.5 disabled:opacity-50">{t4(lang, "social_inviteCta")}</button>
            </div>
          )}
          {(queue || []).map((ch) => (
            <div key={ch.code} className="flex items-center gap-2 rounded-2xl border-2 border-white/40 bg-black/30 px-3 py-2">
              <span className="text-xl">🦊</span>
              <span className="min-w-0 flex-1 truncate font-black text-white"><span className="inline-flex items-center gap-1">{ch.from}<VerifiedBadge show={isVerified(ch.from)} /></span>
                <span className="block text-xs font-bold text-white/80">{t2(lang, "beatPtsPot", { a: ch.target, b: ch.stake * 2 })}</span>
              </span>
              <button onClick={() => acceptQueued(ch)} disabled={queueBusy}
                className="btn-3d btn-gold shrink-0 px-4 py-2 text-sm">{t2(lang, "fight", { n: ch.stake })}</button>
            </div>
          ))}
        </div>
      </section>

      <section className="panel-dark mt-5 p-4">
        <h2 className="font-heading text-xl font-extrabold text-white text-outline-sm">{t2(lang, "friendBattle")}</h2>
        <p className="mt-1 text-sm text-white/75">{t2(lang, "friendBattleDesc")}</p>
        <div className="mt-3 flex gap-2">
          {STAKES.map((s) => (
            <button key={s} onClick={() => setStake(s)} aria-pressed={stake === s}
              className={cn("min-h-11 flex-1 rounded-xl border py-2 font-black active:scale-95",
                stake === s ? "border-amber-300 bg-amber-300/20 text-amber-200" : "border-white/15 text-white/80")}>{s} 🪙</button>
          ))}
        </div>
        <button onClick={createChallenge} className="mt-3 w-full rounded-2xl bg-amber-400 py-3 text-lg font-black text-black active:scale-95">
          {t2(lang, "createChallengeLink")}
        </button>
        {(social.myChallenges || []).map((ch) => (
          <div key={ch.code} className="mt-2 flex items-center justify-between rounded-xl bg-white/[0.04] px-3 py-2 text-sm text-white/70">
            <span>{t2(lang, "targetLine", { code: ch.code, a: ch.target, b: ch.stake * 2 })}</span>
            <button className="min-h-11 shrink-0 px-2 font-bold text-cyan-300" onClick={() => copy(challengeLink(ch), t2(lang, "linkCopied"))}>{t2(lang, "copyLink")}</button>
          </div>
        ))}
      </section>

      <section className="panel-dark mt-5 p-4">
        <h2 className="text-xl font-black text-white">{t2(lang, "groupClan")}</h2>
        {!group ? (
          <>
            <p className="mt-1 text-sm font-semibold leading-snug text-white/75" role="status">{t4(lang, "group_noGroupHint")}</p>
            <div className="mt-3 flex gap-2">
              <input value={groupName} maxLength={24} onChange={(e) => setGroupName(e.target.value)} aria-label={t2(lang, "groupNamePh")} placeholder={t2(lang, "groupNamePh")}
                className="min-h-11 min-w-0 flex-1 rounded-xl border border-white/15 bg-white/[0.05] px-3 py-2.5 text-white placeholder:text-white/80" />
              <button onClick={createGroup} className="min-h-11 rounded-xl bg-emerald-400 px-4 font-black text-black active:scale-95">{t2(lang, "create")}</button>
            </div>
            <div className="mt-2 flex gap-2">
              <input value={joinCode} onChange={(e) => setJoinCode(e.target.value)} aria-label={t2(lang, "groupCodePh")} placeholder={t2(lang, "groupCodePh")}
                className="min-h-11 min-w-0 flex-1 rounded-xl border border-white/15 bg-white/[0.05] px-3 py-2.5 uppercase text-white placeholder:text-white/80" />
              <button onClick={joinGroup} className="min-h-11 rounded-xl bg-cyan-400 px-4 font-black text-black active:scale-95">{t2(lang, "join")}</button>
            </div>
          </>
        ) : (
          <>
            <p className="mt-1 text-lg font-black text-white">{group.emoji} {stripBidiControls(group.name).slice(0, 24)} <span className="text-sm text-white/70">{group.code}</span></p>
            <button className="min-h-11 px-1 text-sm font-bold text-cyan-300" onClick={() => copy(groupLink(group, profile?.nickname), t2(lang, "inviteCopied"))}>{t2(lang, "copyInviteLink")}</button>
            {members.length <= 1 && (
              <div className="mt-2 rounded-2xl border-2 border-dashed border-cyan-300/60 bg-cyan-400/10 px-4 py-4 text-center" role="status">
                <p className="text-sm font-bold leading-snug text-white">🏰 {t4(lang, "group_soloHint")}</p>
                <button onClick={() => copy(t2(lang, "groupInviteText", { name: group.name, url: groupLink(group, profile?.nickname) }), t2(lang, "inviteCopied"))}
                  className="btn-3d btn-pink mt-3 px-6 py-2.5">{t4(lang, "social_inviteCta")}</button>
              </div>
            )}
            <div className="mt-3 space-y-1.5">
              {members.map((m, i) => (
                <div key={m.nickname} className="flex justify-between rounded-xl bg-white/[0.04] px-3 py-2 text-sm">
                  <span className="inline-flex items-center gap-1 font-bold text-white">{i === 0 ? "👑 " : `${i + 1}. `}{m.nickname}<VerifiedBadge show={isVerified(m.nickname)} /></span>
                  <span className="text-white/75">{t2(lang, "ptsDonated", { a: m.score || 0, b: m.donated || 0 })}</span>
                </div>
              ))}
            </div>
            <div className="mt-3 rounded-2xl border-2 border-white/30 bg-black/25 p-3">
              <p className="font-heading font-extrabold text-white text-outline-sm">{t2(lang, "groupChat")}</p>
              <div className="mt-2 max-h-40 space-y-1.5 overflow-y-auto" aria-live="polite">
                {chatMsgs.length === 0 && <p className="text-sm font-semibold text-white/75">{t2(lang, "sayHi")}</p>}
                {chatMsgs.slice(-20).map((m, i) => (
                  <p key={i} className="text-sm text-white/90"><b className="inline-flex items-center gap-1 text-amber-200">{m.nickname}<VerifiedBadge show={isVerified(m.nickname)} />:</b> {m.body}</p>
                ))}
              </div>
              <div className="mt-2 flex gap-2">
                <input value={chatText} onChange={(e) => setChatText(e.target.value.slice(0, 200))}
                  onKeyDown={(e) => { if (e.key === "Enter") document.getElementById("group-chat-send")?.click(); }}
                  placeholder={t2(lang, "msgGroupPh")} aria-label={t2(lang, "groupChatMsg")}
                  className="min-w-0 flex-1 rounded-xl border border-white/25 bg-white/[0.06] px-3 py-2 text-white placeholder:text-white/80" />
                <button id="group-chat-send" className="btn-3d btn-blue px-4 py-2"
                  onClick={async () => {
                    const raw = chatText.trim(); if (!raw || !profile) return;
                    // 2s anti-spam cooldown between group messages.
                    const now = Date.now();
                    if (now - (window.__ttChatAt || 0) < 2000) { toast.error(t2(lang, "slowDown")); return; }
                    window.__ttChatAt = now;
                    const body = censorChatText(raw);
                    if (!body) return;
                    const msg = { nickname: profile.nickname, body };
                    const next = [...chatMsgs, msg].slice(-50);
                    setChatMsgs(next); saveSocial({ groupChat: next }); setChatText("");
                    cloudInsert("group_messages",
                      { group_code: group.code, nickname: profile.nickname, user_id: profile.user_id || null, body },
                      { group_code: group.code, nickname: profile.nickname, body });
                  }}>{t2(lang, "send")}</button>
              </div>
            </div>
            {(() => {
              const lifetime = members.reduce((sum, m) => sum + (m.donated || 0), 0);
              const week = isoWeekKey(new Date());
              // Only donations made this week fill the box (see donate()).
              const donated = group.teamBox?.week === week
                ? Math.max(0, lifetime - (group.teamBox.base || 0)) : 0;
              const claimed = (profile?.team_box_claimed || []).includes(week);
              const pct = Math.min(100, Math.round(donated / 10));
              return (
                <div className="mt-3 rounded-2xl border-2 border-amber-300/60 bg-amber-400/10 p-3">
                  <p className="font-heading font-extrabold text-amber-200">{t2(lang, "teamBox", { n: donated })}</p>
                  <div className="mt-1.5 h-4 overflow-hidden rounded-full border-2 border-white/60 bg-black/40">
                    <div className="h-full bg-gradient-to-r from-amber-300 to-pink-500 transition-all" style={{ width: pct + "%" }} />
                  </div>
                  <button disabled={donated < 1000 || claimed || groupBusy}
                    onClick={async () => {
                      if (busyRef.current) return;
                      busyRef.current = true;
                      setGroupBusy(true);
                      try {
                        await setPref("team_box_claimed", [...(profile?.team_box_claimed || []), week]);
                        await addCurrency({ coins: 300, gems: 3 });
                        toast.success(t2(lang, "teamBoxOpened"));
                      } finally { setGroupBusy(false); busyRef.current = false; }
                    }}
                    className="btn-3d btn-gold mt-2 w-full py-2.5 disabled:opacity-50">
                    {claimed ? t2(lang, "claimedWeek") : donated >= 1000 ? t2(lang, "openTeamBox") : t2(lang, "donateTogether")}
                  </button>
                </div>
              );
            })()}
            <p className="mt-3 text-sm text-white/80">{t2(lang, "groupBankLine", { n: group.bank || 0 })}</p>
            <div className="mt-2 flex gap-2">
              {[50, 100, 250].map((a) => (
                <button key={a} onClick={() => donate(a)} className="flex-1 rounded-xl border border-amber-300/40 py-2 font-black text-amber-200 active:scale-95">{t2(lang, "donateN", { n: a })}</button>
              ))}
              <button onClick={claimBank} className="flex-1 rounded-xl bg-emerald-400 py-2 font-black text-black active:scale-95">{t2(lang, "claimGift")}</button>
            </div>
          </>
        )}
      </section>

      <section className="panel-dark mt-5 p-4">
        <h2 className="mb-3 text-xl font-black text-white">{t2(lang, "battleCardsTitle")}</h2>
        <CardsSection />
      </section>
    </div>
  );
}
