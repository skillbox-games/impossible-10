import { useEffect, useState } from "react";
import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { toast } from "sonner";
import { CardsSection } from "@/components/game/BattleCards";
import { useProfile } from "@/lib/ProfileContext";
import { challengeLink, cloudInsert, groupLink, loadSocial, makeCode, saveSocial } from "@/lib/social";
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

  useEffect(() => {
    setSocial(loadSocial());
    const q = new URLSearchParams(window.location.hash.split("?")[1] || "");
    if (q.get("ch")) setIncoming({ code: q.get("ch"), from: q.get("from") || "A friend", stake: Number(q.get("stake")) || 100, target: Number(q.get("target")) || 500 });
    if (q.get("group")) setJoinCode(q.get("group"));
  }, []);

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
      <h1 className="text-center text-3xl font-black text-white">⚔️ Friends & Groups</h1>
      <p className="mt-1 text-center text-sm text-white/50">Battle for coins 🪙 · coins only, never real money</p>

      {incoming && (
        <section className="mt-5 rounded-3xl border-2 border-rose-400/60 bg-rose-400/10 p-4 text-center">
          <p className="text-lg font-black text-white">{incoming.from} challenges you! ⚔️</p>
          <p className="text-sm text-white/60">Beat {incoming.target} points · pay {incoming.stake} 🪙 · win {incoming.stake * 2} 🪙</p>
          <button onClick={() => acceptChallenge(incoming)}
            className="mt-3 w-full rounded-2xl bg-rose-500 py-3 text-lg font-black text-white active:scale-95">ACCEPT & PLAY</button>
        </section>
      )}

      <section className="mt-5 rounded-3xl border border-white/10 bg-white/[0.03] p-4">
        <h2 className="text-xl font-black text-white">⚔️ 1v1 Friend Battle</h2>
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

      <section className="mt-5 rounded-3xl border border-white/10 bg-white/[0.03] p-4">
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

      <section className="mt-5 rounded-3xl border border-white/10 bg-white/[0.03] p-4">
        <h2 className="mb-3 text-xl font-black text-white">🎴 Battle Cards</h2>
        <CardsSection />
      </section>
    </div>
  );
}
