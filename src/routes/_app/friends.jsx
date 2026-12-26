import { useEffect, useState } from "react";
import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { toast } from "sonner";
import { CardsSection } from "@/components/game/BattleCards";
import { useProfile } from "@/lib/ProfileContext";
import { challengeLink, cloudInsert, cloudSelect, groupLink, loadSocial, makeCode, saveSocial } from "@/lib/social";
import { acceptQueue, fetchQueue, joinQueue, leaveQueue, verifyChallenge } from "@/lib/tournaments";
import { isoWeekKey } from "@/lib/week";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/_app/friends")({
  head: () => ({ meta: [{ title: "Friends & Groups — IMPOSSIBLE 10" }] }),
  component: FriendsPage,
});

const STAKES = [50, 100, 250, 500];

function FriendsPage() {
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
  const [chatText, setChatText] = useState("");
  const [chatMsgs, setChatMsgs] = useState(() => loadSocial().groupChat || []);

  useEffect(() => {
    setSocial(loadSocial());
    const q = new URLSearchParams(window.location.hash.split("?")[1] || "");
    if (q.get("ch")) setIncoming({ code: q.get("ch"), from: q.get("from") || "A friend", stake: Number(q.get("stake")) || 100, target: Number(q.get("target")) || 500 });
    if (q.get("group")) setJoinCode(q.get("group"));
  }, []);

  useEffect(() => {
    const code = loadSocial().group?.code;
    if (!code) return;
    cloudSelect("group_messages", { group_code: code }).then((rows) => {
      if (rows?.length) setChatMsgs(rows.slice(-50).map((r) => ({ nickname: r.nickname, body: r.body })));
    }).catch(() => {});
  }, []);

  const refreshQueue = async () => { if (profile) setQueue(await fetchQueue(profile.nickname)); };
  useEffect(() => { refreshQueue(); const t = window.setInterval(refreshQueue, 12000); return () => window.clearInterval(t); }, [profile?.nickname]);

  const enterQueue = async () => {
    if (!profile || queueBusy) return;
    const lastQ = Number(loadSocial().lastQueueAt || 0);
    if (Date.now() - lastQ < 30000) { toast.error("Slow down — queue cooldown ⏳"); return; }
    saveSocial({ lastQueueAt: Date.now() });
    setQueueBusy(true);
    const ok = await spend({ coins: stake });
    if (!ok) { setQueueBusy(false); toast.error("Not enough coins 🪙"); return; }
    const code = makeCode("Q");
    const target = Math.max(300, profile.best_score || 0);
    const joinedQ = await joinQueue(code, profile.nickname, stake, target);
    setQueueBusy(false);
    if (!joinedQ) { await addCurrency({ coins: stake }); toast.error("Matchmaking needs a registered account — register free first!"); return; }
    const mine = { code, stake, target };
    setMyQueue(mine); saveSocial({ myQueue: mine });
    toast.success("⚔️ You're in the queue! A real player can accept your battle now.");
    refreshQueue();
  };
  const exitQueue = async () => {
    if (!myQueue) return;
    await leaveQueue(myQueue.code);
    await addCurrency({ coins: myQueue.stake });
    setMyQueue(null); saveSocial({ myQueue: null });
    toast("Left the queue — stake refunded 🪙");
  };
  const acceptQueued = async (ch) => {
    if (!profile || queueBusy) return;
    setQueueBusy(true);
    const ok = await spend({ coins: ch.stake });
    if (!ok) { setQueueBusy(false); toast.error(`You need ${ch.stake} coins 🪙`); return; }
    const won = await acceptQueue(ch.code, profile.nickname);
    setQueueBusy(false);
    if (!won) { await addCurrency({ coins: ch.stake }); toast.error("Too late — someone else took that battle!"); refreshQueue(); return; }
    saveSocial({ pendingChallenge: { code: ch.code, from: ch.from, stake: ch.stake, target: ch.target } });
    toast.success(`⚔️ Matched vs ${ch.from}! Beat ${ch.target} to win ${ch.stake * 2} 🪙`);
    navigate({ to: "/play", search: { nick: profile.nickname, map: profile.current_map || 1 } });
  };

  const copy = async (text, msg) => {
    try { await navigator.clipboard.writeText(text); toast.success(msg); }
    catch { toast.error("Copy failed — long-press to copy"); }
  };

  const createChallenge = async () => {
    if (!profile) return;
    const target = Math.max(300, profile.best_score || 0);
    const ok = await spend({ coins: stake });
    if (!ok) { toast.error("Not enough coins 🪙"); return; }
    const ch = { code: makeCode("VS"), from: profile.nickname, stake, target, at: Date.now() };
    cloudInsert("challenges", { code: ch.code, from_nick: ch.from, stake, target });
    const next = saveSocial({ myChallenges: [ch, ...(social.myChallenges || [])].slice(0, 10) });
    setSocial(next);
    copy(`⚔️ I challenge you in IMPOSSIBLE 10! Beat my score ${target} and win ${stake * 2} coins 🪙 ${challengeLink(ch)}`, "Challenge link copied — send it to a friend!");
  };

  const acceptChallenge = async (ch) => {
    if (!profile) return;
    // Never trust stake/target from the URL — verify against the cloud row.
    const v = await verifyChallenge(ch.code);
    if (v.ok === false) { toast.error("This challenge link isn't real 🚫"); return; }
    if (v.ok === true) ch = v.ch;
    else ch = { ...ch, stake: Math.min(ch.stake, 100), target: Math.max(ch.target, 300) };
    if (ch.from === profile.nickname) { toast.error("That's your own challenge 😄"); return; }
    const ok = await spend({ coins: ch.stake });
    if (!ok) { toast.error(`You need ${ch.stake} coins to accept 🪙`); return; }
    saveSocial({ pendingChallenge: ch });
    toast.success(`Battle on! Beat ${ch.target} points to win ${ch.stake * 2} coins ⚔️`);
    navigate({ to: "/play", search: { nick: profile.nickname, map: profile.current_map || 1 } });
  };

  const createGroup = async () => {
    if (!profile || groupName.trim().length < 2) { toast.error("Pick a group name"); return; }
    const group = { code: makeCode("GRP"), name: groupName.trim(), emoji: "🏰", owner: profile.nickname,
      members: [{ nickname: profile.nickname, score: profile.best_score || 0, donated: 0 }] };
    cloudInsert("groups", { code: group.code, name: group.name, emoji: group.emoji, owner: group.owner });
    cloudInsert("group_members", { group_code: group.code, nickname: profile.nickname, score: profile.best_score || 0 });
    setSocial(saveSocial({ group }));
    await setPref("group_code", group.code);
    copy(`🏰 Join my IMPOSSIBLE 10 group "${group.name}"! ${groupLink(group)}`, "Group created — invite link copied!");
  };

  const joinGroup = async () => {
    if (!profile || !joinCode.trim()) return;
    const code = joinCode.trim().toUpperCase();
    const group = social.group?.code === code ? social.group
      : { code, name: "Friend Group", emoji: "🏰", members: [{ nickname: profile.nickname, score: profile.best_score || 0, donated: 0 }] };
    if (!group.members.some((m) => m.nickname === profile.nickname))
      group.members.push({ nickname: profile.nickname, score: profile.best_score || 0, donated: 0 });
    cloudInsert("group_members", { group_code: code, nickname: profile.nickname, score: profile.best_score || 0 });
    setSocial(saveSocial({ group }));
    await setPref("group_code", code);
    toast.success(`You're in! Welcome to the group 🏰`);
  };

  const donate = async (amount) => {
    if (!profile || !social.group) return;
    const ok = await spend({ coins: amount });
    if (!ok) { toast.error("Not enough coins 🪙"); return; }
    const group = { ...social.group, bank: (social.group.bank || 0) + amount,
      members: social.group.members.map((m) => m.nickname === profile.nickname ? { ...m, donated: (m.donated || 0) + amount } : m) };
    setSocial(saveSocial({ group }));
    toast.success(`Donated ${amount} coins to the group bank 🏦`);
  };

  const claimBank = async () => {
    const bank = social.group?.bank || 0;
    if (!bank) { toast("Group bank is empty"); return; }
    await addCurrency({ coins: bank });
    setSocial(saveSocial({ group: { ...social.group, bank: 0 } }));
    toast.success(`+${bank} coins from the group bank 🎁`);
  };

  const group = social.group;
  const members = [...(group?.members || [])].sort((a, b) => (b.score || 0) - (a.score || 0));

  return (
    <div className="mx-auto w-full max-w-md px-4 pb-24 pt-4 sm:max-w-xl lg:max-w-2xl">
      <h1 className="font-heading text-outline text-center text-4xl font-extrabold text-white">⚔️ BATTLE ARENA</h1>
      <p className="mt-1 text-center text-sm text-white/50">Battle for coins 🪙 · coins only, never real money</p>

      {incoming && (
        <section className="mt-5 rounded-3xl border-2 border-rose-400/60 bg-rose-400/10 p-4 text-center">
          <p className="text-lg font-black text-white">{incoming.from} challenges you! ⚔️</p>
          <p className="text-sm text-white/60">Beat {incoming.target} points · pay {incoming.stake} 🪙 · win {incoming.stake * 2} 🪙</p>
          <button onClick={() => acceptChallenge(incoming)}
            className="mt-3 w-full rounded-2xl bg-rose-500 py-3 text-lg font-black text-white active:scale-95">ACCEPT & PLAY</button>
        </section>
      )}

      <section className="arena-banner mt-5 p-4">
        <h2 className="font-heading relative text-2xl font-extrabold text-white text-outline-sm">🌍 1v1 vs REAL PLAYERS</h2>
        <p className="relative mt-1 text-sm font-semibold text-white/85">
          Join the queue or accept a waiting player. Both pay the stake, one run each — winner takes the pot 🪙
        </p>
        <div className="relative mt-3 flex gap-2">
          {STAKES.map((s) => (
            <button key={s} onClick={() => setStake(s)}
              className={cn("flex-1 rounded-2xl border-[2.5px] py-2 font-black active:scale-95",
                stake === s ? "border-amber-200 bg-amber-400 text-amber-950" : "border-white/50 bg-black/30 text-white")}>{s} 🪙</button>
          ))}
        </div>
        {myQueue ? (
          <div className="relative mt-3 text-center">
            <p className="font-heading animate-pulse text-lg font-extrabold text-amber-200 text-outline-sm">
              ⏳ In queue for {myQueue.stake} 🪙 — waiting for a challenger…
            </p>
            <button onClick={exitQueue} className="btn-3d btn-pink mt-2 px-6 py-2.5">LEAVE & REFUND</button>
          </div>
        ) : (
          <button onClick={enterQueue} disabled={queueBusy || !profile} className="btn-3d btn-green relative mt-3 h-14 w-full text-xl">
            ⚔️ FIND A MATCH · {stake} 🪙
          </button>
        )}
        <div className="relative mt-3 space-y-1.5">
          {queue === null && <p className="text-center text-sm font-bold text-white/70">Register free to unlock live matchmaking vs real players.</p>}
          {queue?.length === 0 && <p className="text-center text-sm font-bold text-white/70">Nobody waiting right now — join the queue and be first!</p>}
          {(queue || []).map((ch) => (
            <div key={ch.code} className="flex items-center gap-2 rounded-2xl border-2 border-white/40 bg-black/30 px-3 py-2">
              <span className="text-xl">🦊</span>
              <span className="min-w-0 flex-1 truncate font-black text-white">{ch.from}
                <span className="block text-xs font-bold text-white/65">beat {ch.target} pts · pot {ch.stake * 2} 🪙</span>
              </span>
              <button onClick={() => acceptQueued(ch)} disabled={queueBusy}
                className="btn-3d btn-gold shrink-0 px-4 py-2 text-sm">FIGHT {ch.stake} 🪙</button>
            </div>
          ))}
        </div>
      </section>

      <section className="panel-dark mt-5 p-4">
        <h2 className="font-heading text-xl font-extrabold text-white text-outline-sm">⚔️ 1v1 Friend Battle</h2>
        <p className="mt-1 text-sm text-white/55">Your best score becomes the target. Your friend plays one run — beat it, winner takes the coins. Equip battle cards below first!</p>
        <div className="mt-3 flex gap-2">
          {STAKES.map((s) => (
            <button key={s} onClick={() => setStake(s)}
              className={cn("flex-1 rounded-xl border py-2 font-black active:scale-95",
                stake === s ? "border-amber-300 bg-amber-300/20 text-amber-200" : "border-white/15 text-white/60")}>{s} 🪙</button>
          ))}
        </div>
        <button onClick={createChallenge} className="mt-3 w-full rounded-2xl bg-amber-400 py-3 text-lg font-black text-black active:scale-95">
          CREATE CHALLENGE LINK
        </button>
        {(social.myChallenges || []).map((ch) => (
          <div key={ch.code} className="mt-2 flex items-center justify-between rounded-xl bg-white/[0.04] px-3 py-2 text-sm text-white/70">
            <span>{ch.code} · target {ch.target} · {ch.stake * 2} 🪙</span>
            <button className="font-bold text-cyan-300" onClick={() => copy(challengeLink(ch), "Link copied")}>Copy link</button>
          </div>
        ))}
      </section>

      <section className="panel-dark mt-5 p-4">
        <h2 className="text-xl font-black text-white">🏰 Group / Clan</h2>
        {!group ? (
          <>
            <div className="mt-3 flex gap-2">
              <input value={groupName} onChange={(e) => setGroupName(e.target.value)} placeholder="Group name"
                className="min-w-0 flex-1 rounded-xl border border-white/15 bg-white/[0.05] px-3 py-2.5 text-white placeholder:text-white/30" />
              <button onClick={createGroup} className="rounded-xl bg-emerald-400 px-4 font-black text-black active:scale-95">CREATE</button>
            </div>
            <div className="mt-2 flex gap-2">
              <input value={joinCode} onChange={(e) => setJoinCode(e.target.value)} placeholder="Group code (GRP-XXXXX)"
                className="min-w-0 flex-1 rounded-xl border border-white/15 bg-white/[0.05] px-3 py-2.5 uppercase text-white placeholder:text-white/30" />
              <button onClick={joinGroup} className="rounded-xl bg-cyan-400 px-4 font-black text-black active:scale-95">JOIN</button>
            </div>
          </>
        ) : (
          <>
            <p className="mt-1 text-lg font-black text-white">{group.emoji} {group.name} <span className="text-sm text-white/40">{group.code}</span></p>
            <button className="text-sm font-bold text-cyan-300" onClick={() => copy(groupLink(group), "Invite link copied")}>Copy invite link</button>
            <div className="mt-3 space-y-1.5">
              {members.map((m, i) => (
                <div key={m.nickname} className="flex justify-between rounded-xl bg-white/[0.04] px-3 py-2 text-sm">
                  <span className="font-bold text-white">{i === 0 ? "👑 " : `${i + 1}. `}{m.nickname}</span>
                  <span className="text-white/55">{m.score || 0} pts · donated {m.donated || 0} 🪙</span>
                </div>
              ))}
            </div>
            <div className="mt-3 rounded-2xl border-2 border-white/30 bg-black/25 p-3">
              <p className="font-heading font-extrabold text-white text-outline-sm">💬 GROUP CHAT</p>
              <div className="mt-2 max-h-40 space-y-1.5 overflow-y-auto" aria-live="polite">
                {chatMsgs.length === 0 && <p className="text-sm font-semibold text-white/55">Say hi to your team! 👋</p>}
                {chatMsgs.slice(-20).map((m, i) => (
                  <p key={i} className="text-sm text-white/90"><b className="text-amber-200">{m.nickname}:</b> {m.body}</p>
                ))}
              </div>
              <div className="mt-2 flex gap-2">
                <input value={chatText} onChange={(e) => setChatText(e.target.value.slice(0, 200))}
                  onKeyDown={(e) => { if (e.key === "Enter") document.getElementById("group-chat-send")?.click(); }}
                  placeholder="Message your group…" aria-label="Group chat message"
                  className="min-w-0 flex-1 rounded-xl border border-white/25 bg-white/[0.06] px-3 py-2 text-white placeholder:text-white/35" />
                <button id="group-chat-send" className="btn-3d btn-blue px-4 py-2"
                  onClick={async () => {
                    const raw = chatText.trim(); if (!raw || !profile) return;
                    const body = raw.replace(/\b(fuck|shit|bitch|asshole|dick|pussy|nigger|faggot)\w*/gi, "•••");
                    const msg = { nickname: profile.nickname, body };
                    const next = [...chatMsgs, msg].slice(-50);
                    setChatMsgs(next); saveSocial({ groupChat: next }); setChatText("");
                    cloudInsert("group_messages", { group_code: group.code, nickname: profile.nickname, body });
                  }}>SEND</button>
              </div>
            </div>
            {(() => {
              const donated = members.reduce((sum, m) => sum + (m.donated || 0), 0);
              const week = isoWeekKey(new Date());
              const claimed = (profile?.team_box_claimed || []).includes(week);
              const pct = Math.min(100, Math.round(donated / 10));
              return (
                <div className="mt-3 rounded-2xl border-2 border-amber-300/60 bg-amber-400/10 p-3">
                  <p className="font-heading font-extrabold text-amber-200">🎁 TEAM BOX · {donated}/1,000 🪙 donated</p>
                  <div className="mt-1.5 h-4 overflow-hidden rounded-full border-2 border-white/60 bg-black/40">
                    <div className="h-full bg-gradient-to-r from-amber-300 to-pink-500 transition-all" style={{ width: pct + "%" }} />
                  </div>
                  <button disabled={donated < 1000 || claimed}
                    onClick={async () => {
                      await addCurrency({ coins: 300, gems: 3 });
                      await setPref("team_box_claimed", [...(profile?.team_box_claimed || []), week]);
                      toast.success("🎁 Team Box opened: +300 🪙 +3 💎");
                    }}
                    className="btn-3d btn-gold mt-2 w-full py-2.5 disabled:opacity-50">
                    {claimed ? "✅ CLAIMED THIS WEEK" : donated >= 1000 ? "🎁 OPEN TEAM BOX · 300 🪙 + 3 💎" : "DONATE TOGETHER TO FILL THE BOX"}
                  </button>
                </div>
              );
            })()}
            <p className="mt-3 text-sm text-white/60">Group bank: <b className="text-amber-300">{group.bank || 0} 🪙</b> — donate to help your team, claim when you need it.</p>
            <div className="mt-2 flex gap-2">
              {[50, 100, 250].map((a) => (
                <button key={a} onClick={() => donate(a)} className="flex-1 rounded-xl border border-amber-300/40 py-2 font-black text-amber-200 active:scale-95">Donate {a}</button>
              ))}
              <button onClick={claimBank} className="flex-1 rounded-xl bg-emerald-400 py-2 font-black text-black active:scale-95">Claim 🎁</button>
            </div>
          </>
        )}
      </section>

      <section className="panel-dark mt-5 p-4">
        <h2 className="mb-3 text-xl font-black text-white">🎴 Battle Cards</h2>
        <CardsSection />
      </section>
    </div>
  );
}
