import { useEffect, useState } from "react";
import { Link, createFileRoute, useNavigate } from "@tanstack/react-router";
import { IS_PORTAL } from "@/lib/portal";
import { Mail, Trophy, Percent, Bell } from "lucide-react";
import { toast } from "sonner";
import { useAuth } from "@/lib/AuthContext";
import { useProfile } from "@/lib/ProfileContext";
import { requestMagicLink, normEmail, savePendingRegistration, getKnownRegisteredEmail, ALREADY_REGISTERED, NO_ACCOUNT } from "@/lib/account";
import { t, useLang } from "@/lib/i18n";
import { t2 } from "@/lib/i18n2";

export const Route = createFileRoute("/register")({ validateSearch: (search) => ({ mode: search.mode === "login" ? "login" : "register" }), head: () => ({ meta: [{ title: "Register Free — TRAP TOWN 10" }] }), component: IS_PORTAL ? PortalRedirect : RegisterPage });

// Portal build is guest-only: no login/register screen exists there.
function PortalRedirect() {
  const navigate = useNavigate();
  useEffect(() => { navigate({ to: "/" }); }, [navigate]);
  return null;
}

function RegisterPage() {
  const lang = useLang();
  const { register, user } = useAuth();
  const { profile, registerWithNickname } = useProfile();
  const he = lang === "he";
  const [nick, setNick] = useState(profile?.nickname || "");
  const [showEmail, setShowEmail] = useState(false);
  const { mode: modeParam } = Route.useSearch();
  const knownEmail = getKnownRegisteredEmail();
  const knownReal = knownEmail && knownEmail !== "registered" ? knownEmail : "";
  const alreadyKnown = Boolean(user || profile?.registered || profile?.user_id || profile?.email || knownEmail);
  // Profile/auth may load after mount — derive mode until user switches.
  const [modeOverride, setMode] = useState(null);
  const mode = modeOverride || (alreadyKnown ? "login" : modeParam);
  const [email, setEmail] = useState(knownReal || profile?.email || "");
  const [step, setStep] = useState("form"); // form | sent
  const [optIn, setOptIn] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const nickRegister = async () => {
    if (busy) return;
    if ((nick || profile?.nickname || "").trim().length < 2) { setError(he ? "בחר כינוי (2+ תווים)" : "Pick a nickname (2+ characters)"); return; }
    setBusy(true); setError("");
    try {
      const p = await registerWithNickname(nick || profile?.nickname);
      if (p) { toast.success(he ? "🎉 נרשמת בחינם!" : "🎉 You're in — 100% FREE!"); window.location.hash = "#/"; }
    } finally { setBusy(false); }
  };

  const sendLink = async (e) => {
    e.preventDefault();
    const clean = normEmail(email);
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(clean)) { setError(t2(lang, "validEmail")); return; }
    setBusy(true); setError("");
    try {
      register(clean, optIn);
      savePendingRegistration({ nickname: profile?.nickname || "", email: clean, optIn, mode });
      await requestMagicLink({ email: clean, mode });
      setStep("sent");
      toast.success(t2(lang, "linkSentToast"));
    } catch (err) {
      if (err?.code === ALREADY_REGISTERED) {
        setMode("login");
        if (err.email && err.email !== "registered") setEmail(err.email);
        setError(t2(lang, "alreadyRegistered", { email: err.email && err.email !== "registered" ? err.email : clean }));
      } else if (err?.code === NO_ACCOUNT) { setMode("register"); setError(err.message); }
      else setError(err?.message || t2(lang, "sendLinkError"));
    }
    finally { setBusy(false); }
  };

  const inputCls = "h-12 w-full rounded-xl border border-white/15 bg-white/[0.05] px-4 text-white placeholder:text-white/80 focus:border-emerald-400/60 focus:outline-none";
  return (
    <div className="mx-auto flex min-h-screen w-full max-w-md flex-col justify-center px-5 py-10">
      <div className="arena-banner px-4 py-5 text-center"><div className="animate-bounce-soft relative text-5xl">🏆</div><h1 className="font-heading text-outline relative mt-1 text-3xl font-extrabold text-white">{step === "sent" ? t2(lang, "checkEmail") : t2(lang, "joinTournament")}</h1></div>
      <p className="mt-2 text-sm text-white/80">
        {step === "sent"
          ? t2(lang, "checkEmailDesc", { email })
          : t2(lang, "guestsUnlock")}
      </p>
      <p className="mt-3 rounded-2xl border-2 border-emerald-300 bg-emerald-400/20 px-3 py-2.5 text-center text-[15px] font-black text-emerald-200">{he ? "🎉 ההרשמה 100% בחינם! בלי כרטיס אשראי · 10 שניות" : "🎉 Registration is 100% FREE! No card · 10 seconds"}</p>
      {step === "form" && mode === "register" && !profile?.registered && (
        <div className="mt-4 space-y-3">
          <input aria-label="nickname" placeholder={he ? "בחר כינוי…" : "Pick a nickname…"} value={nick} onChange={(e) => setNick(e.target.value)} maxLength={16} className={inputCls} />
          <button type="button" onClick={nickRegister} disabled={busy} className="btn-3d btn-green h-16 w-full text-lg">🎉 {he ? "הירשם בחינם — רק כינוי!" : "REGISTER FREE — just a nickname!"}</button>
          <p className="text-center text-[12px] font-bold text-white/75">{he ? "בלי מייל · בלי סיסמה · בלי כרטיס" : "No email · No password · No card"}</p>
          {!showEmail && <button type="button" onClick={() => setShowEmail(true)} className="w-full text-center text-sm font-bold text-cyan-300 hover:underline">{he ? "הוסף מייל לשחזור במכשיר אחר (אופציונלי)" : "Add email for other devices (optional)"}</button>}
          {error && <p role="alert" className="text-sm font-bold text-rose-300">{error}</p>}
        </div>
      )}
      {step === "form" && mode === "register" && (
        <ul className="mt-4 space-y-2 text-sm text-white/80">
          <li className="flex items-center gap-2"><Trophy className="h-4 w-4 text-amber-300" /> {t2(lang, "perkTourney")}</li>
          <li className="flex items-center gap-2"><Percent className="h-4 w-4 text-emerald-300" /> <span><b className="text-emerald-300">{t2(lang, "perkDiscount")}</b></span></li>
          <li className="flex items-center gap-2"><Bell className="h-4 w-4 text-cyan-300" /> {t2(lang, "perkCloud")}</li>
        </ul>
      )}
      {(user || (profile?.registered && profile?.email)) && step === "form" ? (
        <p className="mt-6 rounded-xl border border-emerald-400/40 bg-emerald-400/10 p-4 text-sm text-emerald-200">
          {t2(lang, "alreadyRegistered", { email: profile?.email || user?.email || knownReal })}
        </p>
      ) : step === "form" && (mode === "login" || showEmail || profile?.registered) ? (
        <form onSubmit={sendLink} className="mt-6 space-y-4">
          <div className="relative">
            <Mail className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-white/70" />
            <input type="email" autoComplete="email" aria-label={t(lang, "wg_yourEmail")} aria-invalid={Boolean(error) || undefined} placeholder="you@example.com" value={email}
              onChange={(e) => setEmail(e.target.value)} required className={inputCls + " pl-10"} />
          </div>
          {mode === "register" && (<label className="flex cursor-pointer items-start gap-3 rounded-xl border border-white/10 bg-white/[0.03] p-3">
            <input type="checkbox" checked={optIn} onChange={(e) => setOptIn(e.target.checked)} className="mt-0.5 h-4 w-4 accent-emerald-500" />
            <span className="text-[13px] leading-snug text-white/80">{t2(lang, "optInLabel")}</span>
          </label>)}
          {error && <p role="alert" className="text-sm font-bold text-rose-300">{error}</p>}
          <button disabled={busy} className="btn-3d btn-green h-14 w-full text-lg">
            {busy ? t2(lang, "sendingLink") : mode === "login" ? t(lang, "wg_emailMyLink") : t2(lang, "registerFreeBtn")}
          </button>
          <p className="text-center text-sm leading-relaxed text-white/70">
            {t2(lang, "agreePre")}<Link to="/terms" className="text-emerald-300 hover:underline">{t2(lang, "terms")}</Link>{t2(lang, "agreeMid")}
            <Link to="/privacy" className="text-emerald-300 hover:underline">{t2(lang, "privacyPolicy")}</Link>{t2(lang, "agreePost")}
          </p>
        </form>
      ) : step === "form" ? null : (
        <div className="mt-6 space-y-4">
          <div className="rounded-2xl border border-emerald-400/40 bg-emerald-400/10 p-4 text-center text-sm leading-relaxed text-white/85">
            {t2(lang, "openEmailTap")}<br />
            {t2(lang, "comeBack")}
            <span className="mt-1 block font-bold text-emerald-200">{t2(lang, "noCode")}</span>
            <span className="mt-1 block text-[12px] text-white/70">{t2(lang, "noEmailCheck")}</span>
          </div>
          <button type="button" onClick={sendLink} disabled={busy} className="min-h-11 w-full text-center text-sm font-bold text-white/85 hover:text-white">
            {t2(lang, "resendLink")}
          </button>
          {error && <p role="alert" className="text-center text-sm font-bold text-rose-300">{error}</p>}
        </div>
      )}
      {!alreadyKnown && step === "form" && (
        <button type="button" onClick={() => { setMode(mode === "register" ? "login" : "register"); setError(""); }} className="mt-2 min-h-11 px-3 text-center text-sm font-bold text-emerald-300 hover:underline">
          {mode === "register" ? t(lang, "wg_alreadyRegistered") : t(lang, "wg_newHere")}
        </button>
      )}
      <Link to="/" className="mt-3 inline-flex min-h-11 items-center px-3 text-center text-sm font-bold text-emerald-300 hover:underline">{t2(lang, "keepGuest")}</Link>
    </div>
  );
}
