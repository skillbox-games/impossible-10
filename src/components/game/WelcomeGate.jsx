
import { useState } from "react";
import { t, useLang } from "@/lib/i18n";
import { Mail, Trophy, Percent, Save, Play, KeyRound, RotateCcw } from "lucide-react";
import { toast } from "sonner";
import { useAuth } from "@/lib/AuthContext";
import { useProfile } from "@/lib/ProfileContext";
import { normalizeNick, randomGuestNick } from "@/lib/gameLogic";
import { useNavigate } from "@tanstack/react-router";
import { requestCode, verifyCode, fetchCloudProfile, upsertCloudProfile, normEmail, savePendingRegistration, getKnownRegisteredEmail, ALREADY_REGISTERED, NO_ACCOUNT } from "@/lib/account";
import { t2 } from "@/lib/i18n2";
import { DISCOUNT_MS } from "@/lib/discount";

// v3 key: players who saw the old gate (or a cached old version) see this new one.
const SEEN_KEY = "imp10_welcome_seen_v32";
export { APP_VERSION } from "@/lib/version";
import { APP_VERSION } from "@/lib/version";

export function WelcomeGate() {
  const lang = useLang();
  const { user, register, isLoadingAuth } = useAuth();
  const { profile, ready, startProfile, restoreAccount } = useProfile();
  const [dismissed, setDismissed] = useState(() => { try { return window.localStorage.getItem(SEEN_KEY) === "1"; } catch { return false; } });
  const knownEmail = getKnownRegisteredEmail();
  const knownReal = knownEmail && knownEmail !== "registered" ? knownEmail : "";
  // Already registered on this device: login only, never register again.
  const [mode, setMode] = useState(knownEmail ? "login" : "register"); // register | login
  const [step, setStep] = useState("form"); // form | sent
  const [showCode, setShowCode] = useState(false);
  const [nick, setNick] = useState("");
  const [email, setEmail] = useState(knownReal);
  const [code, setCode] = useState("");
  const [optIn, setOptIn] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const navigate = useNavigate();

  if (!ready || isLoadingAuth || dismissed || user || profile?.registered || profile?.user_id || profile?.email) return null;
  const close = () => { try { window.localStorage.setItem(SEEN_KEY, "1"); } catch { /* ignore */ } setDismissed(true); };

  // First-run quick play: ONE tap from this gate into a run — no email,
  // no nickname typing. A typed nickname is honored; otherwise a fun
  // guest name is auto-picked (retrying if it collides). Registration
  // stays available later and keeps all progress.
  const quickPlay = async () => {
    if (busy) return;
    if (profile?.nickname) {
      close();
      navigate({ to: "/play", search: { nick: profile.nickname, map: profile.current_map || 1 } });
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
          navigate({ to: "/play", search: { nick: p.nickname, map: p.current_map || 1 } });
          return;
        }
      }
      // Typed name was rejected (taken): startProfile already toasted why;
      // stay on the gate so they can pick another or register.
    } finally { setBusy(false); }
  };

  const sendCode = async (e) => {
    e?.preventDefault();
    const cleanEmail = normEmail(email);
    const cleanNick = normalizeNick(nick);
    if (mode === "register" && cleanNick.length < 2) { setError(t(lang, "wg_errNick")); return; }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) { setError(t(lang, "wg_errEmail")); return; }
    setBusy(true); setError("");
    try {
      register(cleanEmail, optIn);
      savePendingRegistration({ nickname: cleanNick || profile?.nickname || "", email: cleanEmail, optIn, mode });
      await requestCode({ email: cleanEmail, mode });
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

  const confirm = async (e) => {
    e.preventDefault();
    const cleanEmail = normEmail(email);
    setBusy(true); setError("");
    try {
      const r = await verifyCode(cleanEmail, code);
      if (!r.ok) { setError(r.error); return; }
      const cloud = await fetchCloudProfile(r.user.id).catch(() => null);
      if (cloud?.progress?.nickname) {
        await restoreAccount({ ...cloud.progress, nickname: cloud.nickname, email: cleanEmail, user_id: r.user.id, registered: true, marketing_opt_in: Boolean(cloud.marketing_opt_in) });
        toast.success(t(lang, "wg_welcomeBackToast").replace("{name}", cloud.nickname));
      } else {
        const cleanNick = normalizeNick(nick) || profile?.nickname || "Player";
        const base = profile?.nickname === cleanNick ? profile : await startProfile(cleanNick);
        if (!base) { setError(t2(lang, "nickBelongsRegistered")); return; }
        const full = { ...(base || {}), nickname: cleanNick, email: cleanEmail, user_id: r.user.id, registered: true, marketing_opt_in: optIn,
          shop_discount_until: base?.shop_discount_until || new Date(Date.now() + DISCOUNT_MS).toISOString() };
        await restoreAccount(full);
        upsertCloudProfile(r.user, full).catch((e) => {
          console.error("cloud profile create failed", e);
          // Nickname owned by another account: ProfileContext renames with
          // a suffix and retries; the player keeps all progress.
          if (String(e?.code || e?.message || "").includes("23505")) toast.error(t2(lang, "nickTakenAssign"));
        });
        toast.success(t(lang, "wg_youreIn"));
      }
      close();
    } catch { setError(t(lang, "wg_signInFail")); }
    finally { setBusy(false); }
  };

  const inputCls = "h-12 w-full rounded-xl border border-white/15 bg-white/[0.05] px-4 text-base text-white placeholder:text-white/80 focus:border-emerald-400/60 focus:outline-none";
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-black/90 p-4 backdrop-blur-sm">
      <div className="w-full max-w-sm rounded-3xl border-2 border-emerald-400/40 bg-[#120b24] p-6 shadow-2xl">
        <p className="text-center text-4xl">🎮</p>
        <h2 className="font-heading mt-2 text-center text-[26px] leading-tight text-white">
          {step === "sent" ? <>{t(lang, "wg_checkYour")}<br /><span className="text-emerald-400">{t(lang, "wg_emailWord")}</span></> :
           mode === "login" ? <>{t(lang, "wg_welcome")}<br /><span className="text-emerald-400">{t(lang, "wg_backWord")}</span></> :
           <>{t(lang, "wg_welcomeTo")}<br /><span className="text-emerald-400">TRAP TOWN 10</span></>}
        </h2>
        <p className="mt-2 text-center text-sm leading-relaxed text-white/70">
          {step === "sent" ? <>{t(lang, "wg_sentTap")}<br /><b className="text-emerald-300">{email}</b><br />{t(lang, "wg_sentReturn")}</> :
           mode === "login" ? t(lang, "wg_loginBody") :
           <>{t(lang, "wg_regBody1")}<br /><b className="text-white">{t(lang, "wg_regFree")}</b><br />{t(lang, "wg_regEmailNote")}</>}
        </p>

        {step === "form" && (
          <ul className="mt-4 space-y-2 rounded-2xl bg-white/[0.04] p-3.5 text-[13px] font-medium text-white/85">
            <li className="flex items-center gap-2.5"><Trophy className="h-4 w-4 shrink-0 text-amber-300" /> {t(lang, "wg_benefitTourney")}</li>
            <li className="flex items-center gap-2.5"><Percent className="h-4 w-4 shrink-0 text-emerald-300" /> <span><b className="text-emerald-300">10% {t(lang, "wg_offWord")}</b> {t(lang, "wg_benefitDiscountRest")}</span></li>
            <li className="flex items-center gap-2.5"><Save className="h-4 w-4 shrink-0 text-cyan-300" /> {t(lang, "wg_benefitSave")}</li>
            <li className="flex items-center gap-2.5"><KeyRound className="h-4 w-4 shrink-0 text-violet-300" /> {t(lang, "wg_benefitLink")}</li>
          </ul>
        )}

        {step === "form" ? (
          <form onSubmit={sendCode} className="mt-4 space-y-3">
            {mode === "register" && (
              <div>
                <label htmlFor="wg-nick" className="mb-1 block text-xs font-bold uppercase tracking-wider text-white/75">{t(lang, "nickname")}</label>
                <input id="wg-nick" value={nick} onChange={(e) => setNick(e.target.value)} maxLength={16} placeholder={t(lang, "home_nickPlaceholder")} autoComplete="nickname" autoFocus className={inputCls} />
              </div>
            )}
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
              <Mail className="h-5 w-5" /> {busy ? t(lang, "wg_sending") : mode === "login" ? t(lang, "wg_emailMyLink") : t(lang, "wg_registerBtn")}
            </button>
          </form>
        ) : (
          <div className="mt-4 space-y-3">
            <div className="rounded-2xl border border-emerald-400/40 bg-emerald-400/10 p-4 text-center text-sm leading-relaxed text-white/85">
              {t(lang, "wg_openEmail")} <b className="text-emerald-300">{t(lang, "wg_signInWord")}</b>.<br />
              {t(lang, "wg_comeBack")}
              <span className="mt-1 block text-[12px] text-white/70">{t(lang, "wg_noEmail")}</span>
            </div>
            <button type="button" onClick={() => sendCode()} disabled={busy} className="flex w-full items-center justify-center gap-1.5 text-[13px] text-white/75 hover:text-white">
              <RotateCcw className="h-3.5 w-3.5" /> {t(lang, "wg_resend")}
            </button>
            {!showCode ? (
              <button type="button" onClick={() => setShowCode(true)} className="min-h-11 w-full text-center text-sm font-bold text-white/85 hover:underline">
                {t(lang, "wg_gotCode")}
              </button>
            ) : (
              <form onSubmit={confirm} className="space-y-3">
                <label htmlFor="wg-code" className="mb-1 block text-center text-xs font-bold uppercase tracking-wider text-white/75">{t(lang, "wg_codeLabel")}</label>
                <input id="wg-code" inputMode="numeric" autoComplete="one-time-code" maxLength={6} value={code}
                  onChange={(e) => setCode(e.target.value.replace(/\D/g, ""))} placeholder="• • • • • •" autoFocus
                  className="h-16 w-full rounded-xl border-2 border-emerald-400/50 bg-white/[0.05] text-center text-3xl font-bold tracking-[0.4em] text-white placeholder:text-white/80 focus:outline-none" />
                {error && <p role="alert" className="text-center text-sm font-bold text-rose-300">{error}</p>}
                <button disabled={busy || code.length !== 6} className="font-heading flex h-14 w-full items-center justify-center gap-2 rounded-xl bg-emerald-400 text-base text-[#0a0714] active:scale-95 disabled:opacity-50">
                  <Play className="h-5 w-5" /> {busy ? t(lang, "wg_checking") : t(lang, "wg_verifyPlay")}
                </button>
              </form>
            )}
            {error && !showCode && <p role="alert" className="text-center text-sm font-bold text-rose-300">{error}</p>}
          </div>
        )}

        <button type="button" onClick={quickPlay} disabled={busy}
          className="font-heading mt-4 flex h-14 w-full items-center justify-center gap-2 rounded-xl border-2 border-white/25 bg-white/[0.06] text-base text-white active:scale-95 disabled:opacity-60">
          <Play className="h-5 w-5" /> {t(lang, "wg_playGuest")}
        </button>
        <p className="mt-1.5 text-center text-[12px] text-white/70">{t(lang, "guest")}</p>

        <div className="mt-4 flex items-center justify-between text-[13px]">
          {knownEmail ? <span className="text-white/70">{t(lang, "wg_alreadyRegistered")}</span> : (
          <button onClick={() => { setMode(mode === "register" ? "login" : "register"); setStep("form"); setError(""); }} className="text-emerald-300 hover:underline">
            {mode === "register" ? t(lang, "wg_alreadyRegistered") : t(lang, "wg_newHere")}
          </button>)}
          <span />
        </div>
        <p className="mt-3 text-center text-xs text-white/70">
          {t(lang, "wg_agreePre")} <a className="underline" href="#/terms">{t(lang, "wg_terms")}</a> & <a className="underline" href="#/privacy">{t(lang, "wg_privacy")}</a> · {APP_VERSION}
        </p>
      </div>
    </div>
  );
}
