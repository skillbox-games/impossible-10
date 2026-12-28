import { useEffect, useState } from "react";
import { motionOk } from "@/lib/a11y";
import { toast } from "sonner";
import { X } from "lucide-react";
import { useProfile } from "@/lib/ProfileContext";
import { INVITE_TIERS, WHEEL_PRIZES } from "@/lib/maps";
import { RewardedHeartModal } from "./RewardedHeartModal";
import confetti from "canvas-confetti";
import { playTone } from "@/lib/sound";
import { AD_COIN_DAILY_CAP, AD_COIN_REWARD } from "@/lib/rewardedAds";
import { todayKey } from "@/lib/gameLogic";
import { cn } from "@/lib/utils";
import { t, useLang } from "@/lib/i18n";
import { ShareSheet } from "./ShareSheet";
import { Link } from "@tanstack/react-router";
import { inviteText, inviteUrl } from "@/lib/share";
import { isRegistered } from "@/lib/discount";
import { t4 } from "@/lib/i18n4";
import { IS_PORTAL } from "@/lib/portal";

const seenToday = (k) => { try { return localStorage.getItem(k) === todayKey(); } catch { return true; } };
const markSeen = (k) => { try { localStorage.setItem(k, todayKey()); } catch { /* ignore */ } };

function Shell({ title, onClose, children }) {
  const lang = useLang();
  useEffect(() => {
    const onKey = (e) => { if (e.key === "Escape") onClose(); };
    document.addEventListener("keydown", onKey);
    const prev = document.body.style.overflow; document.body.style.overflow = "hidden";
    return () => { document.removeEventListener("keydown", onKey); document.body.style.overflow = prev; };
  }, [onClose]);
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/85 px-4 py-6 backdrop-blur" onClick={onClose}>
      <div role="dialog" aria-modal="true" aria-label={title} onClick={(e)=>e.stopPropagation()} className="panel-cartoon relative max-h-[92dvh] w-full max-w-md overflow-y-auto overscroll-contain p-5 sm:max-w-lg sm:p-7">
        <div className="flex items-start justify-between gap-2">
          <h2 className="ribbon text-xl sm:text-2xl">{title}</h2>
          <button onClick={onClose} aria-label={t(lang, "closeBtn")} className="grid h-11 w-11 shrink-0 place-items-center rounded-full border-[3px] border-white bg-rose-600 font-black text-white shadow-[0_4px_0_#9f1239] active:translate-y-0.5"><X className="h-5 w-5" /></button>
        </div>
        {children}
      </div>
    </div>
  );
}

const WHEEL_COLORS = [
  ["#fbbf24", "#d97706"], ["#38bdf8", "#0369a1"], ["#f472b6", "#be185d"],
  ["#4ade80", "#15803d"], ["#c084fc", "#7c3aed"], ["#fb923c", "#c2410c"],
  ["#2dd4bf", "#0f766e"], ["#facc15", "#a16207"], ["#e879f9", "#a21caf"],
];
const prizeIcon = (p) => p.coins ? "🪙" : p.gems ? "💎" : p.extra_lives ? "❤️" : "🎨";
const prizeText = (p, lang) => p.coins ? `${p.coins}` : p.gems ? `${p.gems}` : p.extra_lives ? t(lang, "pop_heart") : t(lang, "pop_skin");

export function WheelPopup({ open, onClose }) {
  const lang = useLang();
  const { profile, spinWheel } = useProfile();
  const [adOpen, setAdOpen] = useState(false);
  const [deg, setDeg] = useState(0);
  const [result, setResult] = useState(null);
  const [busy, setBusy] = useState(false);
  const last = Date.parse(profile?.wheel_last_at || "");
  const ready = !Number.isFinite(last) || Date.now() - last >= 86400000;
  if (!open) return null;
  const n = WHEEL_PRIZES.length, seg = 360 / n, R = 150, C = 160;
  const pt = (a, r) => [C + r * Math.sin(a * Math.PI / 180), C - r * Math.cos(a * Math.PI / 180)];
  const spin = async (viaAd = false) => {
    if (busy) return;
    setBusy(true); setResult(null);
    const res = await spinWheel(viaAd);
    if (!res?.ok) { setBusy(false); toast.error(t(lang, "pop_wheelRecharging")); return; }
    const target = deg + 360 * 7 + ((360 - (res.idx * seg + seg / 2) - (deg % 360)) % 360 + 360) % 360;
    setDeg(target);
    // tick sounds that slow down with the wheel
    let delay = 55;
    const tick = () => { playTone("tick", profile?.sound_on !== false); delay *= 1.16; if (delay < 620) setTimeout(tick, delay); };
    setTimeout(tick, 60);
    setTimeout(() => {
      setResult(res.prize); setBusy(false); playTone("coin", profile?.sound_on !== false);
      if (motionOk(profile)) confetti({ particleCount: 160, spread: 110, origin: { y: 0.4 }, colors: ["#f59e0b", "#ec4899", "#38bdf8", "#22c55e", "#a855f7"] });
    }, 5400);
  };
  return (
    <Shell title={t(lang, "pop_prizeWheel")} onClose={onClose}>
      <p className="mt-3 text-center text-base font-semibold text-indigo-900/70">{t(lang, "pop_freeSpinSub")}</p>
      <div className="relative mx-auto mt-4 w-[min(84vw,340px)]">
        {/* pointer */}
        <div className="absolute left-1/2 top-[-14px] z-20 -translate-x-1/2 drop-shadow-[0_4px_4px_rgba(0,0,0,.4)]">
          <div className="h-0 w-0 border-x-[18px] border-t-[30px] border-x-transparent border-t-rose-500" />
        </div>
        <svg viewBox="0 0 320 320" className="w-full drop-shadow-[0_18px_28px_rgba(0,0,0,.4)]">
          <defs>
            {WHEEL_COLORS.map(([a, b], i) => (
              <radialGradient key={i} id={`wg${i}`} cx="50%" cy="50%" r="65%">
                <stop offset="55%" stopColor={a} /><stop offset="100%" stopColor={b} />
              </radialGradient>
            ))}
            <radialGradient id="hub" cx="38%" cy="32%" r="80%">
              <stop offset="0%" stopColor="#fef3c7" /><stop offset="60%" stopColor="#f59e0b" /><stop offset="100%" stopColor="#b45309" />
            </radialGradient>
          </defs>
          <circle cx={C} cy={C} r={158} fill="#7c2d12" />
          <circle cx={C} cy={C} r={158} fill="none" stroke="#fbbf24" strokeWidth="5" />
          <g style={{ transform: `rotate(${deg}deg)`, transformOrigin: "160px 160px", transition: busy || result ? "transform 5.2s cubic-bezier(.12,.75,.08,1)" : "none" }}>
            {WHEEL_PRIZES.map((p, i) => {
              const [x1, y1] = pt(i * seg, R), [x2, y2] = pt((i + 1) * seg, R);
              const mid = i * seg + seg / 2;
              const [tx, ty] = pt(mid, R * 0.72);
              return (
                <g key={i}>
                  <path d={`M${C},${C} L${x1},${y1} A${R},${R} 0 0 1 ${x2},${y2} Z`}
                    fill={`url(#wg${i})`} stroke="#fff" strokeWidth="3.5" strokeLinejoin="round" />
                  <g transform={`translate(${tx},${ty}) rotate(${mid})`}>
                    <text textAnchor="middle" y="-8" fontSize="27">{prizeIcon(p)}</text>
                    <text textAnchor="middle" y="17" fontSize="17" fontWeight="800" fill="#fff"
                      stroke="rgba(0,0,0,.45)" strokeWidth="3.5" paintOrder="stroke" fontFamily="'Baloo 2',sans-serif">
                      {prizeText(p, lang)}
                    </text>
                  </g>
                </g>
              );
            })}
          </g>
          {/* rim lights */}
          {Array.from({ length: 18 }).map((_, i) => {
            const [x, y] = pt(i * 20, 158);
            return <circle key={i} cx={x} cy={y} r="6.5" fill="#fef08a" stroke="#d97706" strokeWidth="2"
              className={i % 2 ? "bulb" : "bulb-alt"} />;
          })}
          <circle cx={C} cy={C} r="46" fill="url(#hub)" stroke="#fff" strokeWidth="5" />
          <text x={C} y={C - 2} textAnchor="middle" fontSize="21" fontWeight="800" fill="#713f12" fontFamily="'Baloo 2',sans-serif">{t(lang, "pop_free")}</text>
          <text x={C} y={C + 20} textAnchor="middle" fontSize="15" fontWeight="800" fill="#92400e" fontFamily="'Baloo 2',sans-serif">{t(lang, "pop_spin")}</text>
        </svg>
      </div>
      {result ? (
        <div className="animate-pop-in mt-4 text-center">
          <span className="ribbon text-2xl">{t(lang, "pop_youWon").replace("{prize}", result.coins ? `${result.coins} 🪙` : result.gems ? `${result.gems} 💎` : result.extra_lives ? "❤️ " + t(lang, "pop_heart") : "🎨 " + t(lang, "pop_skin"))}</span>
        </div>
      ) : null}
      <button disabled={!ready || busy || !!result} onClick={() => spin(false)}
        className="btn-3d btn-green mt-5 h-16 w-full text-3xl">
        {busy ? t(lang, "pop_spinning") : result ? t(lang, "pop_comeBack") : ready ? t(lang, "pop_spinFree") : t(lang, "pop_recharging")}
      </button>
      {!IS_PORTAL && !ready && !busy && profile?.wheel_ad_date !== todayKey() && (
        <button onClick={() => setAdOpen(true)} disabled={busy}
          className="btn-3d btn-gold mt-3 h-12 w-full text-lg">{t(lang, "pop_watchAdSpin")}</button>
      )}
      <RewardedHeartModal open={adOpen} onClose={() => setAdOpen(false)} remaining={1}
        rewardLabel={t(lang, "pop_extraSpin")}
        onComplete={async () => { setAdOpen(false); spin(true); return true; }} />
    </Shell>
  );
}

export function InvitePopup({ open, onClose }) {
  const lang = useLang();
  const [sheet, setSheet] = useState(false);
  const { profile, claimInviteTier } = useProfile();
  if (IS_PORTAL || !open || !profile) return null; // no invite/share on portal
  const count = profile.invites_count || 0;
  const url = `${window.location.origin}${window.location.pathname}?ref=${encodeURIComponent(profile.nickname)}`;
  const copy = async () => {
    try { await navigator.clipboard.writeText(t(lang, "pop_inviteShare").replace("{url}", url)); toast.success(t(lang, "pop_inviteCopied")); }
    catch { toast.error(t(lang, "pop_copyFailed")); }
  };
  return (
    <Shell title={t(lang, "pop_inviteTitle")} onClose={onClose}>
      <p className="mt-1 text-base font-semibold text-indigo-950">{t(lang, "pop_friendsJoined").replace("{count}", count)}</p>
      <p className="mt-2 rounded-2xl bg-indigo-50 px-3 py-2 text-sm font-semibold leading-snug text-indigo-950">{t4(lang, "invite_steps")}</p>
      {!isRegistered(profile) && (
        <div className="mt-2 rounded-2xl border-2 border-amber-400 bg-amber-100 px-3 py-2" role="alert">
          <p className="text-sm font-bold leading-snug text-amber-950">{t4(lang, "invite_registerFirst")}</p>
          <Link to="/register" onClick={onClose} className="btn-3d btn-gold mt-2 flex h-11 w-full text-base">{t4(lang, "invite_registerCta")}</Link>
        </div>
      )}
      <button onClick={() => setSheet(true)} className="btn-3d btn-green mt-4 h-14 w-full text-xl">📤 {t(lang, "pop_inviteTitle")}</button>
      <button onClick={copy} className="mt-2 h-12 w-full rounded-2xl bg-cyan-400 text-base font-bold uppercase tracking-wider text-black">🔗 {t(lang, "pop_copyLink")}</button>
      <ShareSheet open={sheet} onClose={() => setSheet(false)} text={inviteText(profile)} url={inviteUrl(profile.nickname)} />
      {/* Shell is a LIGHT panel — reward tiles need dark ink on solid tints,
          never white/pale text (that was invisible white-on-white). */}
      <div className="mt-4 grid grid-cols-2 gap-2">
        {INVITE_TIERS.map((reward, i) => {
          const tier = i + 1;
          const claimed = (profile.invite_claimed || []).includes(tier);
          const unlocked = count >= tier;
          return (
            <button key={tier} disabled={!unlocked || claimed}
              onClick={async () => { const r = await claimInviteTier(tier); if (r?.ok) { playTone("coin", profile?.sound_on !== false); toast.success(t(lang, "pop_coinsToast").replace("{n}", r.reward.toLocaleString())); } }}
              className={cn("rounded-xl border-[3px] px-3 py-3 text-left shadow-[0_4px_0_rgba(30,27,75,.25)]", claimed ? "border-emerald-600 bg-emerald-100 text-emerald-900" : unlocked ? "border-amber-500 bg-amber-200 text-amber-950" : "border-indigo-200 bg-indigo-50 text-indigo-950")}>
              <span className="block text-sm font-bold">{t(lang, tier > 1 ? "pop_friends" : "pop_friend").replace("{n}", tier)}</span>
              <span className="block text-base font-bold">🪙 {reward.toLocaleString()} {claimed ? "✓" : unlocked ? "· " + t(lang, "claimBtn").toUpperCase() : "🔒"}</span>
            </button>
          );
        })}
      </div>
    </Shell>
  );
}

export function HomePopups() {
  const lang = useLang();
  const { profile } = useProfile();
  const [wheel, setWheel] = useState(false);
  const [invite, setInvite] = useState(false);
  useEffect(() => {
    // PLAY first: no auto-popup interrupts a player who has not finished
    // a run yet. The wheel (a reward) may greet returning players daily;
    // the invite ask waits for settled players and repeats at most
    // every 3 days instead of nagging on every visit.
    if (!profile || (profile.games_played || 0) < 1) return;
    // The one-time onboarding tour also greets the player back on home
    // after run 1 (z-90, ~600ms) — an auto wheel/invite popup opening
    // under it (z-50, ~1200ms) stacked two modals and ambushed the
    // player when the tour closed. Tour first; popup next visit.
    try { if (!localStorage.getItem("imp10_tour_done")) return; } catch { /* ignore */ }
    const t = setTimeout(() => {
      const last = Date.parse(profile.wheel_last_at || "");
      const wheelReady = !Number.isFinite(last) || Date.now() - last >= 86400000;
      let inviteDue = false;
      try {
        const seenAt = Date.parse(localStorage.getItem("imp10_invite_popup_at") || "");
        inviteDue = !IS_PORTAL && (profile.games_played || 0) >= 3
          && (!Number.isFinite(seenAt) || Date.now() - seenAt >= 3 * 86400000);
      } catch { inviteDue = false; }
      if (wheelReady && !seenToday("imp10_wheel_popup")) { markSeen("imp10_wheel_popup"); setWheel(true); }
      else if (inviteDue) {
        try { localStorage.setItem("imp10_invite_popup_at", new Date().toISOString()); } catch { /* ignore */ }
        setInvite(true);
      }
      if ((profile.daily_streak || 0) >= 2 && !seenToday("imp10_streak_popup")) {
        markSeen("imp10_streak_popup");
        toast(t(lang, "pop_streakToast").replace("{n}", profile.daily_streak), { description: t(lang, "pop_streakDesc") });
      }
    }, 1200);
    return () => clearTimeout(t);
  }, [profile?.nickname]);
  return (<><WheelPopup open={wheel} onClose={() => setWheel(false)} /><InvitePopup open={invite} onClose={() => setInvite(false)} /></>);
}

export function PromoButtons() {
  const lang = useLang();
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
        <button className={btn} onClick={() => setWheel(true)}><span className="text-3xl">🎡</span>{t(lang, "wheel")}<span className="text-xs font-medium text-white/70">{t(lang, "pop_freeDaily")}</span></button>
        <button className={btn} onClick={() => setInvite(true)}><span className="text-3xl">👥</span>{t(lang, "pop_inviteBtn")}<span className="text-xs font-medium text-amber-300">{t(lang, "pop_upToCoins")}</span></button>
        <button className={btn} disabled={!profile || left <= 0} onClick={() => setAd(true)}><span className="text-3xl">📺</span>{t(lang, "pop_watchAd")}<span className="text-xs font-medium text-emerald-300">{t(lang, "pop_adLeft").replace("{reward}", AD_COIN_REWARD).replace("{left}", left)}</span></button>
      </div>
      <WheelPopup open={wheel} onClose={() => setWheel(false)} />
      <InvitePopup open={invite} onClose={() => setInvite(false)} />
      <RewardedHeartModal open={ad} onClose={() => setAd(false)} remaining={left} rewardLabel={`+${AD_COIN_REWARD} 🪙`}
        onComplete={async () => { const r = await claimAdCoins(); return !!r?.ok; }} />
    </>
  );
}
