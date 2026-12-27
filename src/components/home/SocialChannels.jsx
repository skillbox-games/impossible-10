import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import confetti from "canvas-confetti";
import { useLang } from "@/lib/i18n";
import { t7, CHANNELS } from "@/lib/i18n7";
import { useProfile } from "@/lib/ProfileContext";
import { motionOk } from "@/lib/a11y";
import { playTone } from "@/lib/sound";

function deviceClaimed() {
  try { return window.localStorage.getItem("imp10_social_gift_claimed") === "1"; } catch { return false; }
}

const AWAY_MS = 20000;
const PENDING_KEY = "imp10_social_gift_pending";

function readPending() {
  try { const v = JSON.parse(window.localStorage.getItem(PENDING_KEY) || "null"); return v && v.at ? v : null; } catch { return null; }
}

export function SocialGiftBanner({ ensureProfile }) {
  const lang = useLang();
  const { profile, claimSocialGift } = useProfile();
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [stage, setStage] = useState("choose"); // choose | away | confirm
  const [left, setLeft] = useState(20);
  const [tooFast, setTooFast] = useState(false);
  const leftAt = useRef(0);
  const wasHidden = useRef(false);
  const claimed = !!profile?.social_gift_claimed || deviceClaimed();

  // Resume a pending trip (app switch / reload) — if 20s already passed, go to confirm.
  useEffect(() => {
    const pend = readPending();
    if (pend && !claimed) {
      leftAt.current = pend.at;
      wasHidden.current = true;
      if (Date.now() - pend.at >= AWAY_MS) { setStage("confirm"); setOpen(true); }
      else { setStage("away"); }
    }
  }, []);

  // Track actually leaving the game (tab/app switch) and coming back.
  useEffect(() => {
    if (stage !== "away") return undefined;
    const tick = () => {
      const remain = Math.ceil((AWAY_MS - (Date.now() - leftAt.current)) / 1000);
      setLeft(Math.max(0, remain));
      if (!document.hidden && wasHidden.current) {
        if (Date.now() - leftAt.current >= AWAY_MS) { setStage("confirm"); setOpen(true); }
        else { setTooFast(true); setStage("choose"); try { window.localStorage.removeItem(PENDING_KEY); } catch { void 0; } }
      }
    };
    const onVis = () => { if (document.hidden) wasHidden.current = true; tick(); };
    const onBlur = () => { wasHidden.current = true; };
    const onFocus = () => tick();
    document.addEventListener("visibilitychange", onVis);
    window.addEventListener("blur", onBlur);
    window.addEventListener("focus", onFocus);
    const iv = window.setInterval(tick, 500);
    tick();
    return () => { document.removeEventListener("visibilitychange", onVis); window.removeEventListener("blur", onBlur); window.removeEventListener("focus", onFocus); window.clearInterval(iv); };
  }, [stage]);

  if (claimed) return null;

  const goChannel = () => {
    leftAt.current = Date.now();
    wasHidden.current = false;
    setTooFast(false);
    setLeft(20);
    try { window.localStorage.setItem(PENDING_KEY, JSON.stringify({ at: leftAt.current })); } catch { void 0; }
    setStage("away");
  };

  const claim = async () => {
    setBusy(true);
    try {
      if (!profile && ensureProfile) await ensureProfile();
      const r = await claimSocialGift();
      try { window.localStorage.removeItem(PENDING_KEY); } catch { void 0; }
      if (r?.ok) {
        playTone("coin", profile?.sound_on !== false);
        if (motionOk(profile)) confetti({ particleCount: 90, spread: 80, origin: { y: 0.55 } });
        toast.success(t7(lang, "giftDone"), { description: "+5,000 🪙" });
        setOpen(false);
      } else toast.success(t7(lang, "giftDone"));
    } finally { setBusy(false); }
  };

  return (
    <>
      <button onClick={() => setOpen(true)}
        className="relative mx-auto mt-4 block w-full max-w-md overflow-hidden rounded-[28px] border-[3px] border-white p-4 text-start shadow-[0_8px_0_rgba(30,27,75,.55)] active:scale-[0.98]"
        style={{ background: "linear-gradient(150deg,#dc2626,#db2777 55%,#7c3aed)" }}>
        <span className="flex items-center gap-3">
          <span className="animate-bounce-soft text-5xl">🎁</span>
          <span className="min-w-0 flex-1">
            <span className="font-heading block text-xl font-extrabold leading-tight text-white text-outline">{t7(lang, "giftTitle")}</span>
            <span className="block text-sm font-black text-white text-outline-sm">{t7(lang, "giftBody")}</span>
          </span>
        </span>
      </button>
      {open && (
        <div className="fixed inset-0 z-[90] grid place-items-center bg-black/70 p-4" role="dialog" aria-modal="true" aria-label={t7(lang, "giftTitle")}>
          <div className="panel-cartoon w-full max-w-sm p-5 text-center">
            <p className="text-6xl">🎁</p>
            <h2 className="font-heading mt-2 text-2xl font-extrabold text-indigo-950">{t7(lang, "giftTitle")}</h2>
            {stage === "choose" && (
              <>
                <p className="mt-2 text-sm font-bold text-indigo-900">{t7(lang, "giftStep1")}</p>
                {tooFast && <p className="mt-2 rounded-xl bg-red-100 px-3 py-2 text-sm font-black text-red-700">{t7(lang, "giftTooFast")}</p>}
                <div className="mt-4 grid grid-cols-2 gap-2">
                  {CHANNELS.map((c) => (
                    <a key={c.id} href={c.url} target="_blank" rel="noopener noreferrer" onClick={goChannel}
                      className={`btn-3d bg-gradient-to-b ${c.cls} px-2 py-2.5 text-sm text-white`}>
                      {c.icon} {c.label}
                    </a>
                  ))}
                </div>
              </>
            )}
            {stage === "away" && (
              <p className="mt-3 rounded-2xl bg-indigo-100 px-3 py-4 text-lg font-black text-indigo-950" aria-live="polite">
                {t7(lang, "giftWait").replace("{s}", String(left))}
              </p>
            )}
            {stage === "confirm" && (
              <>
                <p className="mt-2 text-base font-black text-indigo-950">{t7(lang, "giftConfirmQ")}</p>
                <button onClick={claim} disabled={busy} className="btn-3d btn-green mt-4 w-full py-3 text-lg disabled:opacity-60">
                  {t7(lang, "giftYes")}
                </button>
                <button onClick={() => { setStage("choose"); try { window.localStorage.removeItem(PENDING_KEY); } catch { void 0; } }}
                  className="btn-3d mt-2 w-full bg-gradient-to-b from-red-500 to-red-700 py-2.5 text-sm text-white">
                  {t7(lang, "giftNo")}
                </button>
              </>
            )}
            <p className="mt-3 text-xs font-semibold text-indigo-900/70">{t7(lang, "giftTrust")}</p>
            <button onClick={() => setOpen(false)} className="mt-2 text-sm font-black text-indigo-900 underline">{t7(lang, "giftLater")}</button>
          </div>
        </div>
      )}
    </>
  );
}

export function FollowUs() {
  const lang = useLang();
  return (
    <section className="panel-dark mx-auto mt-4 max-w-md p-4" aria-label={t7(lang, "followUs")}>
      <p className="font-heading text-center text-lg font-extrabold text-white text-outline-sm">❤️ {t7(lang, "followUs")}</p>
      <div className="mt-3 grid grid-cols-2 gap-2.5">
        {CHANNELS.map((c) => (
          <a key={c.id} href={c.url} target="_blank" rel="noopener noreferrer"
            className={`btn-3d bg-gradient-to-b ${c.cls} min-h-14 flex-col !gap-0 px-2 py-2 text-white`}>
            <span className="text-base font-black">{c.icon} {c.label}</span>
            <span className="block max-w-full truncate text-[11px] font-bold opacity-90">{c.name}</span>
          </a>
        ))}
      </div>
    </section>
  );
}
