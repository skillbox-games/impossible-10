
import { useState } from "react";
import { LANGS, setLang, t, useLang } from "@/lib/i18n";
import { Mail, Trophy, Percent, Save, Play, KeyRound, RotateCcw } from "lucide-react";
import { toast } from "sonner";
import { useAuth } from "@/lib/AuthContext";
import { useProfile } from "@/lib/ProfileContext";
import { normalizeNick, randomGuestNick, todayKey } from "@/lib/gameLogic";
import { useNavigate } from "@tanstack/react-router";
import { requestMagicLink, normEmail, savePendingRegistration, getKnownRegisteredEmail, ALREADY_REGISTERED, NO_ACCOUNT } from "@/lib/account";
import { t2 } from "@/lib/i18n2";
import { t4 } from "@/lib/i18n4";
import { t7 } from "@/lib/i18n7";
import { currentBeatTarget } from "@/lib/share";

// v3 key: players who saw the old gate (or a cached old version) see this new one.
const SEEN_KEY = "imp10_welcome_seen_v32";
export { APP_VERSION } from "@/lib/version";
import { APP_VERSION } from "@/lib/version";

export function WelcomeGate({ force = false } = {}) {
  const lang = useLang();
  const { user, register, isLoadingAuth } = useAuth();
  const { profile, ready, startProfile, registerWithNickname } = useProfile();
  const [showEmail, setShowEmail] = useState(false);
  const he = lang === "he";
  const [dismissed, setDismissed] = useState(() => { try { return window.localStorage.getItem(SEEN_KEY) === "1"; } catch { return false; } });
  const knownEmail = getKnownRegisteredEmail();
  const knownReal = knownEmail && knownEmail !== "registered" ? knownEmail : "";
  // Already registered on this device: login only, never register again.
  const [mode, setMode] = useState(knownEmail ? "login" : "register"); // register | login
  const [step, setStep] = useState("form"); // form | sent
  const [nick, setNick] = useState("");
  const nickValue = nick || profile?.nickname || "";
  const [email, setEmail] = useState(knownReal);
  const [optIn, setOptIn] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const navigate = useNavigate();

  if (!ready || isLoadingAuth || (!force && dismissed) || user || profile?.registered || profile?.user_id || profile?.email) return null;
  const close = () => { try { window.localStorage.setItem(SEEN_KEY, "1"); } catch { /* ignore */ } setDismissed(true); };

  // First-run quick play: ONE tap from this gate into a run — no email,
  // no nickname typing. A typed nickname is honored; otherwise a fun
  // guest name is auto-picked (retrying if it collides). Registration
  // stays available later and keeps all progress.
  // Beat-me duel landing: banner above guest PLAY + target carried in.
  const beat = currentBeatTarget(profile?.nickname || "");
  const beatSearch = beat
    ? { rival: beat.nick, beat: beat.score, lvl: beat.level,
        ...(beat.daily === todayKey() ? { daily: beat.daily } : {}) }
    : {};
  const quickPlay = async () => {
    if (busy) return;
    if (profile?.nickname) {
      close();
      navigate({ to: "/play", search: { nick: profile.nickname, map: profile.current_map || 1, ...beatSearch } });
      return;
    }
    const typed = normalizeNick(nick);
    setBusy(true); setError("");
    try {
      const attempts = typed.length >= 2 ? [typed] : [randomGuestNick(), randomGuestNick(), randomGuestNick()];
      for (const name of attempts) {
        const p = await startProfile(name);
        if (p) {
          close();
          navigate({ to: "/play", search: { nick: p.nickname, map: p.current_map || 1, ...beatSearch } });
          return;
        }
      }
      // Typed name was rejected (taken): startProfile already toasted why;
      // stay on the gate so they can pick another or register.
    } finally { setBusy(false); }
  };

  const nickRegister = async () => {
    if (busy) return;
    const clean = normalizeNick(nickValue);
    if (clean.length < 2 && !profile?.nickname) { setError(t(lang, "wg_errNick")); return; }
    setBusy(true); setError("");
    try {
      const p = await registerWithNickname(clean || profile?.nickname);
      if (p) {
        toast.success(he ? "🎉 נרשמת בחינם! ברוך הבא" : "🎉 You're in — 100% FREE!");
        close();
        navigate({ to: "/play", search: { nick: p.nickname, map: p.current_map || 1, ...beatSearch } });
      }
    } finally { setBusy(false); }
  };

  const sendLink = async (e) => {
    e?.preventDefault();
    const cleanEmail = normEmail(email);
    const cleanNick = normalizeNick(nickValue);
    if (mode === "register" && cleanNick.length < 2) { setError(t(lang, "wg_errNick")); return; }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) { setError(t(lang, "wg_errEmail")); return; }
    setBusy(true); setError("");
    try {
      register(cleanEmail, optIn);
      savePendingRegistration({ nickname: cleanNick || profile?.nickname || "", email: cleanEmail, optIn, mode });
      await requestMagicLink({ email: cleanEmail, mode });
      setStep("sent");
      toast.success(t(lang, "wg_linkSent"));
    } catch (err) {
      if (err?.code === ALREADY_REGISTERED) {
        // Duplicate signup blocked: switch to login, progress restores on sign-in.
        setMode("login"); setStep("form");
        if (err.email && err.email !== "registered") setEmail(err.email);
        setError(t2(lang, "alreadyRegistered", { email: err.email && err.email !== "registered" ? err.email : cleanEmail }));
      } else if (err?.code === NO_ACCOUNT) { setMode("register"); setError(err.message); }
      else setError(err?.message || t(lang, "wg_sendFail"));
    }
    finally { setBusy(false); }
  };

  // Guest-first: in register mode the one-tap PLAY is the hero at the
  // top (no email wall before the fun); registration is the save-your-
  // progress option below it. Returning (login) players keep the link
  // form first, with guest play underneath.
  const guestFirst = step === "form";
  const guestBlock = (
    <>
      {beat && (
        <p role="status" className="mt-4 rounded-2xl border-2 border-amber-300/60 bg-amber-400/15 px-3 py-2.5 text-center text-sm font-black leading-snug text-amber-200">
          {beat.nick
            ? t4(lang, "beat_banner", { name: beat.nick, level: beat.level, score: beat.score.toLocaleString("en-US") })
            : t4(lang, "beat_bannerNoNick", { level: beat.level, score: beat.score.toLocaleString("en-US") })}
        </p>
      )}
      <button type="button" onClick={quickPlay} disabled={busy}
        className={guestFirst
          ? "font-heading mt-4 flex h-16 w-full items-center justify-center gap-2 rounded-2xl bg-emerald-400 text-xl text-[#0a0714] shadow-[0_6px_0_#065f46] active:translate-y-1 active:shadow-none disabled:opacity-60"
          : "font-heading mt-4 flex h-14 w-full items-center justify-center gap-2 rounded-xl border-2 border-white/25 bg-white/[0.06] text-base text-white active:scale-95 disabled:opacity-60"}>
        <Play className="h-6 w-6" /> {t(lang, "wg_playGuest")}
      </button>
      <p className="mt-1.5 text-center text-[12px] text-white/70">{t7(lang, "gateNote")}</p>
        <p className="mt-2 rounded-xl border border-amber-300/50 bg-amber-400/15 px-3 py-2 text-center text-[12px] font-black leading-snug text-amber-200">{t7(lang, "offer24")}</p>
    </>
  );
  const inputCls = "h-12 w-full rounded-xl border border-white/15 bg-white/[0.05] px-4 text-base text-white placeholder:text-white/80 focus:border-emerald-400/60 focus:outline-none";
  // aria-modal promises keyboard users stay inside: trap Tab within the
  // dialog and let Escape dismiss it like the ✕ button does.
  const trapKeys = (e) => {
    if (e.key === "Escape") { if (!force) close(); return; }
    if (e.key !== "Tab") return;
    const els = [...e.currentTarget.querySelectorAll('button:not([disabled]), input:not([disabled]), a[href]')]
      .filter((el) => el.offsetParent !== null);
    if (!els.length) return;
    const first = els[0], last = els[els.length - 1];
    if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
    else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
    else if (!els.includes(document.activeElement)) { e.preventDefault(); first.focus(); }
  };
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-black/90 p-4 backdrop-blur-sm" onKeyDown={trapKeys}>
      <div role="dialog" aria-modal="true" aria-labelledby="wg-title" className="relative my-auto max-h-[92dvh] w-full max-w-sm overflow-y-auto overscroll-contain rounded-3xl border-2 border-emerald-400/40 bg-[#120b24] p-6 shadow-2xl">{!force && <button type="button" onClick={close} aria-label={t(lang,"closeBtn")} className="absolute end-3 top-3 grid h-11 w-11 place-items-center rounded-full bg-white/10 text-xl text-white">✕</button>}
        <p className="text-center text-4xl" aria-hidden="true">🎮</p>
        <h2 id="wg-title" className="font-heading mt-2 text-center text-[26px] leading-tight text-white">
          {force && step !== "sent" ? <span className="text-emerald-400">{t7(lang, "gateTitle")}</span> :
           step === "sent" ? <>{t(lang, "wg_checkYour")}<br /><span className="text-emerald-400">{t(lang, "wg_emailWord")}</span></> :
           mode === "login" ? <>{t(lang, "wg_welcome")}<br /><span className="text-emerald-400">{t(lang, "wg_backWord")}</span></> :
           <>{t(lang, "wg_welcomeTo")}<br /><span className="text-emerald-400">TRAP TOWN 10</span></>}
        </h2>
        <p className="mt-2 text-center text-sm leading-relaxed text-white/70">
          {force && step !== "sent" ? t7(lang, "gateBody") :
           step === "sent" ? <>{t(lang, "wg_sentTap")}<br /><b className="text-emerald-300">{email}</b><br />{t(lang, "wg_sentReturn")}</> :
           mode === "login" ? t(lang, "wg_loginBody") :
           <>{t(lang, "wg_regBody1")}<br /><b className="text-white">{t(lang, "wg_regFree")}</b><br />{t(lang, "wg_regEmailNote")}</>}
        </p>

        <p className="mt-3 rounded-2xl border-2 border-emerald-300 bg-emerald-400/20 px-3 py-2.5 text-center text-[15px] font-black leading-snug text-emerald-200">{he ? "🎉 ההרשמה 100% בחינם! בלי כרטיס אשראי · 10 שניות" : "🎉 Registration is 100% FREE! No card · 10 seconds"}</p>
        {guestFirst && !force && guestBlock}

        {step === "form" && mode === "register" && (
          <ul className="mt-4 space-y-2 rounded-2xl bg-white/[0.04] p-3.5 text-[13px] font-medium text-white/85">
            <li className="flex items-center gap-2.5"><Trophy className="h-4 w-4 shrink-0 text-amber-300" /> {t(lang, "wg_benefitTourney")}</li>
            <li className="flex items-center gap-2.5"><Percent className="h-4 w-4 shrink-0 text-emerald-300" /> <span><b className="text-emerald-300">10% {t(lang, "wg_offWord")}</b> {t(lang, "wg_benefitDiscountRest")}</span></li>
            <li className="flex items-center gap-2.5"><Save className="h-4 w-4 shrink-0 text-cyan-300" /> {t(lang, "wg_benefitSave")}</li>
            <li className="flex items-center gap-2.5"><KeyRound className="h-4 w-4 shrink-0 text-violet-300" /> {t(lang, "wg_benefitLink")}</li>
          </ul>
        )}

        {step === "form" ? (
          <form onSubmit={sendLink} className="mt-4 space-y-3">
            {mode === "register" && (
              <div>
                <label htmlFor="wg-nick" className="mb-1 block text-xs font-bold uppercase tracking-wider text-white/75">{t(lang, "nickname")}</label>
                <input id="wg-nick" value={nickValue} onChange={(e) => setNick(e.target.value)} maxLength={16} placeholder={t(lang, "home_nickPlaceholder")} autoComplete="nickname" className={inputCls} />
              </div>
            )}
            {mode === "register" && !showEmail && (
              <>
                <button type="button" onClick={nickRegister} disabled={busy} className="font-heading flex h-16 w-full items-center justify-center gap-2 rounded-2xl bg-emerald-400 text-lg text-[#0a0714] shadow-[0_6px_0_#065f46] active:translate-y-1 active:shadow-none disabled:opacity-60">
                  🎉 {he ? "הירשם בחינם — רק כינוי!" : "REGISTER FREE — just a nickname!"}
                </button>
                <p className="text-center text-[12px] font-bold text-white/75">{he ? "בלי מייל · בלי סיסמה · בלי כרטיס · ההתקדמות נשמרת" : "No email · No password · No card · Progress saved"}</p>
                <button type="button" onClick={() => setShowEmail(true)} className="w-full text-center text-[13px] font-bold text-cyan-300 hover:underline">
                  {he ? "רוצה גם מייל לשחזור במכשיר אחר? (אופציונלי)" : "Add email for other devices? (optional)"}
                </button>
              </>
            )}
            {(mode !== "register" || showEmail) && (<>
            <div>
              <label htmlFor="wg-email" className="mb-1 block text-xs font-bold uppercase tracking-wider text-white/75">{mode === "register" ? t(lang, "wg_step2Email") : t(lang, "wg_yourEmail")}</label>
              <div className="relative">
                <Mail className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-white/70" />
                <input id="wg-email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="you@example.com" autoComplete="email" className={inputCls + " pl-10"} />
              </div>
              <p className="mt-1 text-sm text-white/70">{t(lang, "wg_emailNote")}</p>
            </div>
            {mode === "register" && (
              <label className="flex cursor-pointer items-start gap-2.5 text-[12px] leading-snug text-white/75">
                <input type="checkbox" checked={optIn} onChange={(e) => setOptIn(e.target.checked)} className="mt-0.5 h-4 w-4 accent-emerald-500" />
                {t(lang, "wg_optIn")}
              </label>
            )}
            {error && <p role="alert" className="text-sm font-bold text-rose-300">{error}</p>}
            <button disabled={busy} className="font-heading flex h-14 w-full items-center justify-center gap-2 rounded-xl bg-emerald-400 text-base text-[#0a0714] active:scale-95 disabled:opacity-60">
              <Mail className="h-5 w-5" /> {busy ? t(lang, "wg_sending") : mode === "login" ? t(lang, "wg_emailMyLink") : (he ? "הירשם בחינם עם מייל" : "Register FREE with email")}
            </button>
            </>)}
          </form>
        ) : (
          <div className="mt-4 space-y-3">
            <div className="rounded-2xl border border-emerald-400/40 bg-emerald-400/10 p-4 text-center text-sm leading-relaxed text-white/85">
              {t(lang, "wg_openEmail")} <b className="text-emerald-300">{t(lang, "wg_signInWord")}</b>.<br />
              {t(lang, "wg_comeBack")}
              <span className="mt-1 block font-bold text-emerald-200">{t(lang, "wg_noCode")}</span>
              <span className="mt-1 block text-[12px] text-white/70">{t(lang, "wg_noEmail")}</span>
            </div>
            <button type="button" onClick={() => sendLink()} disabled={busy} className="flex w-full items-center justify-center gap-1.5 text-[13px] text-white/75 hover:text-white">
              <RotateCcw className="h-3.5 w-3.5" /> {t(lang, "wg_resend")}
            </button>
            {error && <p role="alert" className="text-center text-sm font-bold text-rose-300">{error}</p>}
          </div>
        )}

        {!guestFirst && !force && guestBlock}

        <div className="mt-4 flex items-center justify-between text-[13px]">
          {knownEmail ? <span className="text-white/70">{t(lang, "wg_alreadyRegistered")}</span> : (
          <button onClick={() => { setMode(mode === "register" ? "login" : "register"); setStep("form"); setError(""); }} className="text-emerald-300 hover:underline">
            {mode === "register" ? t(lang, "wg_alreadyRegistered") : t(lang, "wg_newHere")}
          </button>)}
          <span />
        </div>
        <div className="mt-4 flex flex-wrap items-center justify-center gap-1" role="group" aria-label={t(lang, "language")}>
          {LANGS.map((l) => (
            <button key={l.code} type="button" onClick={() => setLang(l.code)}
              aria-pressed={lang === l.code} aria-label={l.name} title={l.native}
              className={`grid h-11 w-11 place-items-center rounded-full text-lg transition active:scale-90 ${lang === l.code ? "bg-emerald-400/25 ring-2 ring-emerald-300" : "opacity-60 hover:opacity-100"}`}>
              {l.flag}
            </button>
          ))}
        </div>
        <p className="mt-3 text-center text-xs text-white/70">
          {t(lang, "wg_agreePre")} <a className="underline" href="#/terms">{t(lang, "wg_terms")}</a> & <a className="underline" href="#/privacy">{t(lang, "wg_privacy")}</a> · {APP_VERSION}
        </p>
      </div>
    </div>
  );
}
