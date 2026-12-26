import { useEffect, useState } from "react";
import { toast } from "sonner";
import { X } from "lucide-react";
import { useProfile } from "@/lib/ProfileContext";
import { INVITE_TIERS, WHEEL_PRIZES } from "@/lib/maps";
import { RewardedHeartModal } from "./RewardedHeartModal";
import { AD_COIN_DAILY_CAP, AD_COIN_REWARD } from "@/lib/rewardedAds";
import { todayKey } from "@/lib/gameLogic";
import { cn } from "@/lib/utils";

const seenToday = (k) => { try { return localStorage.getItem(k) === todayKey(); } catch { return true; } };
const markSeen = (k) => { try { localStorage.setItem(k, todayKey()); } catch {} };

function Shell({ title, onClose, children }) {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/85 px-4 py-6 backdrop-blur">
      <div className="max-h-[92vh] w-full max-w-md overflow-y-auto rounded-3xl border border-white/15 bg-[#0b0817] p-5 sm:max-w-lg sm:p-7">
        <div className="flex items-center justify-between">
          <h2 className="font-heading text-2xl text-white sm:text-3xl">{title}</h2>
          <button onClick={onClose} className="grid h-10 w-10 place-items-center rounded-full border border-white/15 text-white/70"><X className="h-5 w-5" /></button>
        </div>
        {children}
      </div>
    </div>
  );
}

export function WheelPopup({ open, onClose }) {
  const { profile, spinWheel } = useProfile();
  const [deg, setDeg] = useState(0);
  const [result, setResult] = useState(null);
  const [busy, setBusy] = useState(false);
  const last = Date.parse(profile?.wheel_last_at || "");
  const ready = !Number.isFinite(last) || Date.now() - last >= 86400000;
  if (!open) return null;
  const spin = async () => {
    setBusy(true);
    const res = await spinWheel();
    if (!res?.ok) { setBusy(false); toast.error("Wheel is recharging — once every 24 hours"); return; }
    const seg = 360 / WHEEL_PRIZES.length;
    setDeg(360 * 6 + (360 - res.idx * seg - seg / 2));
    setTimeout(() => { setResult(res.prize); setBusy(false); }, 2600);
  };
  return (
    <Shell title="🎡 Wheel of Fortune" onClose={onClose}>
      <p className="mt-1 text-base text-white/60">One free spin every 24 hours.</p>
      <div className="relative mx-auto mt-5 h-72 w-72 sm:h-80 sm:w-80">
        <div className="absolute left-1/2 top-0 z-10 -translate-x-1/2 text-3xl">▼</div>
        <div className="h-full w-full rounded-full border-4 border-amber-400/60 transition-transform duration-[2500ms] ease-out"
          style={{ transform: `rotate(${deg}deg)`, background: `conic-gradient(${WHEEL_PRIZES.map((_, i) => `${["#065f46","#7c2d12","#1e3a8a","#701a75","#164e63","#713f12","#831843","#14532d","#7f1d1d"][i]} ${i * 40}deg ${(i + 1) * 40}deg`).join(",")})` }}>
          {WHEEL_PRIZES.map((p, i) => (
            <span key={i} className="absolute left-1/2 top-1/2 text-sm font-bold text-white"
              style={{ transform: `rotate(${i * 40 + 20}deg) translateY(-118px) translateX(-50%)` }}>{p.label}</span>
          ))}
        </div>
        <div className="absolute left-1/2 top-1/2 grid h-16 w-16 -translate-x-1/2 -translate-y-1/2 place-items-center rounded-full bg-[#0b0817] text-2xl">💀</div>
      </div>
      {result ? <p className="mt-4 text-center text-xl font-bold text-emerald-300">You won {result.label}!</p> : null}
      <button disabled={!ready || busy || !!result} onClick={spin}
        className="mt-5 h-14 w-full rounded-2xl bg-amber-400 text-lg font-bold uppercase tracking-wider text-black disabled:opacity-40">
        {result ? "Come back tomorrow" : ready ? "SPIN FREE" : "Recharging… 24h"}
      </button>
    </Shell>
  );
}

export function InvitePopup({ open, onClose }) {
  const { profile, claimInviteTier } = useProfile();
  if (!open || !profile) return null;
  const count = profile.invites_count || 0;
  const url = `${window.location.origin}${window.location.pathname}?ref=${encodeURIComponent(profile.nickname)}`;
  const copy = async () => {
    try { await navigator.clipboard.writeText(`Only 1% beat IMPOSSIBLE 10 💀 10 maps, 100 levels. Join with my link, get 250 free coins: ${url}`); toast.success("Invite link copied!"); }
    catch { toast.error("Copy failed"); }
  };
  return (
    <Shell title="👥 Invite Friends" onClose={onClose}>
      <p className="mt-1 text-base text-white/60">Friends joined: <b className="text-white">{count}/10</b>. Every friend unlocks a bigger coin reward.</p>
      <button onClick={copy} className="mt-4 h-14 w-full rounded-2xl bg-cyan-400 text-lg font-bold uppercase tracking-wider text-black">Copy invite link</button>
      <div className="mt-4 grid grid-cols-2 gap-2">
        {INVITE_TIERS.map((reward, i) => {
          const tier = i + 1;
          const claimed = (profile.invite_claimed || []).includes(tier);
          const unlocked = count >= tier;
          return (
            <button key={tier} disabled={!unlocked || claimed}
              onClick={async () => { const r = await claimInviteTier(tier); if (r?.ok) toast.success(`+${r.reward.toLocaleString()} coins!`); }}
              className={cn("rounded-xl border px-3 py-3 text-left", claimed ? "border-emerald-400/40 bg-emerald-400/10 text-emerald-300" : unlocked ? "border-amber-400/60 bg-amber-400/15 text-white" : "border-white/10 bg-white/[0.03] text-white/40")}>
              <span className="block text-sm font-bold">{tier} friend{tier > 1 ? "s" : ""}</span>
              <span className="block text-base font-bold">🪙 {reward.toLocaleString()} {claimed ? "✓" : unlocked ? "· CLAIM" : "🔒"}</span>
            </button>
          );
        })}
      </div>
    </Shell>
  );
}

export function HomePopups() {
  const { profile } = useProfile();
  const [wheel, setWheel] = useState(false);
  const [invite, setInvite] = useState(false);
  useEffect(() => {
    if (!profile) return;
    const t = setTimeout(() => {
      const last = Date.parse(profile.wheel_last_at || "");
      const wheelReady = !Number.isFinite(last) || Date.now() - last >= 86400000;
      if (wheelReady && !seenToday("imp10_wheel_popup")) { markSeen("imp10_wheel_popup"); setWheel(true); }
      else if (!seenToday("imp10_invite_popup")) { markSeen("imp10_invite_popup"); setInvite(true); }
      if ((profile.daily_streak || 0) >= 2 && !seenToday("imp10_streak_popup")) {
        markSeen("imp10_streak_popup");
        toast(`🔥 ${profile.daily_streak}-day streak!`, { description: "Claim today's reward to keep it alive." });
      }
    }, 1200);
    return () => clearTimeout(t);
  }, [profile?.nickname]);
  return (<><WheelPopup open={wheel} onClose={() => setWheel(false)} /><InvitePopup open={invite} onClose={() => setInvite(false)} /></>);
}

export function PromoButtons() {
  const { profile, claimAdCoins } = useProfile();
  const [wheel, setWheel] = useState(false);
  const [invite, setInvite] = useState(false);
  const [ad, setAd] = useState(false);
  const used = profile?.ad_coins_date === todayKey() ? profile.ad_coins_today || 0 : 0;
  const left = Math.max(0, AD_COIN_DAILY_CAP - used);
  const btn = "flex flex-col items-center gap-1 rounded-2xl border border-white/12 bg-white/[0.04] px-2 py-4 text-base font-bold text-white active:scale-95";
  return (
    <>
      <div className="grid grid-cols-3 gap-2.5">
        <button className={btn} onClick={() => setWheel(true)}><span className="text-3xl">🎡</span>Wheel<span className="text-xs font-medium text-white/45">free daily</span></button>
        <button className={btn} onClick={() => setInvite(true)}><span className="text-3xl">👥</span>Invite<span className="text-xs font-medium text-amber-300">up to 10,000 🪙</span></button>
        <button className={btn} disabled={!profile || left <= 0} onClick={() => setAd(true)}><span className="text-3xl">📺</span>Watch Ad<span className="text-xs font-medium text-emerald-300">+{AD_COIN_REWARD} 🪙 · {left} left</span></button>
      </div>
      <WheelPopup open={wheel} onClose={() => setWheel(false)} />
      <InvitePopup open={invite} onClose={() => setInvite(false)} />
      <RewardedHeartModal open={ad} onClose={() => setAd(false)} remaining={left} rewardLabel={`+${AD_COIN_REWARD} 🪙`}
        onComplete={async () => { const r = await claimAdCoins(); return !!r?.ok; }} />
    </>
  );
}
