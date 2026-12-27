import { useCallback, useEffect, useRef, useState } from "react";
import { useLang } from "@/lib/i18n";
import { useProfile } from "@/lib/ProfileContext";
import { useAuth } from "@/lib/AuthContext";
import { isRegistered } from "@/lib/discount";
import { guestGateBlocked } from "@/lib/guestGate";
import { isAdminUnlocked } from "@/lib/admin";
import { GUIDE_PAGES, GUIDE_UI } from "@/lib/guideData";

// Same key as the old 3-step tour: players who already finished it are
// not ambushed again, and HomePopups keeps waiting for this key.
const KEY = "imp10_tour_done";
const WELCOME_KEY = "imp10_welcome_seen_v32";
export const GUIDE_EVENT = "imp10-open-guide";
export const openGuide = () => {
  try { window.dispatchEvent(new CustomEvent(GUIDE_EVENT)); } catch { /* ignore */ }
};

/** Button that opens the full guide (home + settings). */
export function GuideButton({ className = "" }) {
  const lang = useLang();
  const ui = GUIDE_UI[lang] || GUIDE_UI.en;
  return (
    <button onClick={openGuide} className={className} aria-haspopup="dialog">
      <span className="block text-base font-extrabold">{ui[4]}</span>
      <span className="block text-sm font-bold opacity-80">{ui[5]}</span>
    </button>
  );
}

/**
 * v54 full guide: 12 pages, Next/Back/Skip, progress bar.
 * Auto-shows once for a new player (after language + welcome gate,
 * never stacked over them, never over the forced registration gate).
 * Manual open via openGuide() from home/settings buttons.
 * Mount with auto={false} on pages that should not auto-show (settings).
 */
export function OnboardingTour({ auto = true } = {}) {
  const lang = useLang();
  const { profile } = useProfile();
  const { user } = useAuth();
  const [step, setStep] = useState(-1);
  const nextRef = useRef(null);
  const pages = GUIDE_PAGES[lang] || GUIDE_PAGES.en;
  const ui = GUIDE_UI[lang] || GUIDE_UI.en;
  const registered = isRegistered(profile) || !!user;
  const gateForced = guestGateBlocked(profile, registered) && !isAdminUnlocked(profile?.nickname);

  const close = useCallback(() => {
    try { localStorage.setItem(KEY, "1"); } catch { /* ignore */ }
    setStep(-1);
  }, []);

  // Manual open (button on home/settings)
  useEffect(() => {
    const onOpen = () => setStep(0);
    window.addEventListener(GUIDE_EVENT, onOpen);
    return () => window.removeEventListener(GUIDE_EVENT, onOpen);
  }, []);

  // Auto-show for new players: wait until language is chosen and the
  // welcome gate is dismissed (or first run finished), polling briefly
  // because dismissing the gate does not remount home.
  useEffect(() => {
    if (!auto || step >= 0 || gateForced) return undefined;
    let tries = 0;
    const check = () => {
      try {
        if (localStorage.getItem(KEY) || !localStorage.getItem("imp10_lang")) return false;
        const welcomeDone = localStorage.getItem(WELCOME_KEY) === "1";
        const played = (profile?.games_played || 0) >= 1;
        if (welcomeDone || played) { setStep(0); return true; }
      } catch { /* ignore */ }
      return false;
    };
    if (check()) return undefined;
    const id = window.setInterval(() => {
      tries += 1;
      if (check() || tries > 120) window.clearInterval(id);
    }, 1000);
    return () => window.clearInterval(id);
  }, [auto, step, gateForced, profile?.games_played, lang]);

  // Keyboard + focus + scroll lock while open
  useEffect(() => {
    if (step < 0) return undefined;
    nextRef.current?.focus();
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKey = (e) => {
      const rtl = document.documentElement.dir === "rtl";
      if (e.key === "Escape") close();
      else if (e.key === (rtl ? "ArrowLeft" : "ArrowRight")) {
        setStep((s) => (s >= pages.length - 1 ? s : s + 1));
      } else if (e.key === (rtl ? "ArrowRight" : "ArrowLeft")) {
        setStep((s) => Math.max(0, s - 1));
      }
    };
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("keydown", onKey);
      document.body.style.overflow = prevOverflow;
    };
  }, [step, close, pages.length]);

  if (step < 0) return null;
  const [emoji, title, body] = pages[step];
  const last = step === pages.length - 1;
  return (
    <div className="fixed inset-0 z-[90] grid place-items-center overflow-y-auto bg-black/75 p-4"
      role="dialog" aria-modal="true" aria-label={title}>
      <div className="panel-cartoon my-auto w-full max-w-sm p-6 text-center">
        <p className="text-sm font-black uppercase tracking-wide text-indigo-900/70">
          {ui[6]} {step + 1}/{pages.length}
        </p>
        <div className="mt-2 h-3 overflow-hidden rounded-full bg-indigo-200" dir="ltr"
          role="progressbar" aria-valuenow={step + 1} aria-valuemin={1} aria-valuemax={pages.length}>
          <div className="h-full rounded-full bg-gradient-to-r from-pink-500 to-purple-600 transition-all"
            style={{ width: `${((step + 1) / pages.length) * 100}%` }} />
        </div>
        <p className="animate-mascot mt-4 text-7xl" aria-hidden="true">{emoji}</p>
        <h2 className="font-heading mt-3 text-2xl font-extrabold leading-snug text-indigo-950">{title}</h2>
        <p className="mt-2 min-h-[96px] text-lg font-bold leading-relaxed text-indigo-950/90">{body}</p>
        <div className="mt-4 flex gap-2.5">
          {step > 0 && (
            <button onClick={() => setStep(step - 1)}
              className="btn-3d btn-blue h-14 shrink-0 px-4 text-lg">
              {ui[1]}
            </button>
          )}
          <button ref={nextRef} onClick={() => (last ? close() : setStep(step + 1))}
            className="btn-3d btn-green h-14 flex-1 text-2xl">
            {last ? ui[3] : ui[0]}
          </button>
        </div>
        {!last && (
          <button onClick={close} className="mt-3 text-base font-bold text-indigo-900/80 underline">
            {ui[2]}
          </button>
        )}
      </div>
    </div>
  );
}
export default OnboardingTour;
