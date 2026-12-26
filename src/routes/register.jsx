import { useState } from "react";
import { Link, createFileRoute, useNavigate } from "@tanstack/react-router";
import { Mail, Trophy, Percent, Bell, Play } from "lucide-react";
import { toast } from "sonner";
import { useAuth } from "@/lib/AuthContext";
import { useProfile } from "@/lib/ProfileContext";
import { requestCode, verifyCode, fetchCloudProfile, normEmail, savePendingRegistration, getKnownRegisteredEmail, ALREADY_REGISTERED, NO_ACCOUNT } from "@/lib/account";
import { t, useLang } from "@/lib/i18n";
import { t2 } from "@/lib/i18n2";

export const Route = createFileRoute("/register")({ validateSearch: (search) => ({ mode: search.mode === "login" ? "login" : "register" }), head: () => ({ meta: [{ title: "Register Free — TRAP TOWN 10" }] }), component: RegisterPage });

function RegisterPage() {
  const lang = useLang();
  const { register, user } = useAuth();
  const { profile } = useProfile();
  const navigate = useNavigate();
  const { mode: modeParam } = Route.useSearch();
  const knownEmail = getKnownRegisteredEmail();
  const knownReal = knownEmail && knownEmail !== "registered" ? knownEmail : "";
  const alreadyKnown = Boolean(user || profile?.registered || profile?.user_id || profile?.email || knownEmail);
  // Profile/auth may load after mount — derive mode until user switches.
  const [modeOverride, setMode] = useState(null);
  const mode = modeOverride || (alreadyKnown ? "login" : modeParam);
  const [email, setEmail] = useState(knownReal || profile?.email || "");
  const [code, setCode] = useState("");
  const [step, setStep] = useState("form"); // form | sent
  const [showCode, setShowCode] = useState(false);
  const [optIn, setOptIn] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const sendCode = async (e) => {
    e.preventDefault();
    const clean = normEmail(email);
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(clean)) { setError(t2(lang, "validEmail")); return; }
    setBusy(true); setError("");
    try {
      register(clean, optIn);
      savePendingRegistration({ nickname: profile?.nickname || "", email: clean, optIn, mode });
      await requestCode({ email: clean, mode });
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

  const confirm = async (e) => {
    e.preventDefault();
    const clean = normEmail(email);
    setBusy(true); setError("");
    try {
      const r = await verifyCode(clean, code);
      if (!r.ok) { setError(r.error); return; }
      const cloud = await fetchCloudProfile(r.user.id).catch(() => null);
      if (!cloud) {
        toast.success(t2(lang, "youreInToast"));
      } else {
        toast.success(t2(lang, "welcomeBackToast"));
      }
      navigate({ to: "/tournament" });
    } catch { setError(t2(lang, "signInError")); }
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
      {step === "form" && mode === "register" && (
        <ul className="mt-4 space-y-2 text-sm text-white/80">
          <li className="flex items-center gap-2"><Trophy className="h-4 w-4 text-amber-300" /> {t2(lang, "perkTourney")}</li>
          <li className="flex items-center gap-2"><Percent className="h-4 w-4 text-emerald-300" /> <span><b className="text-emerald-300">{t2(lang, "perkDiscount")}</b></span></li>
          <li className="flex items-center gap-2"><Bell className="h-4 w-4 text-cyan-300" /> {t2(lang, "perkCloud")}</li>
        </ul>
      )}
      {(user || profile?.registered) && step === "form" ? (
        <p className="mt-6 rounded-xl border border-emerald-400/40 bg-emerald-400/10 p-4 text-sm text-emerald-200">
          {t2(lang, "alreadyRegistered", { email: profile?.email || user?.email || knownReal })}
        </p>
      ) : step === "form" ? (
        <form onSubmit={sendCode} className="mt-6 space-y-4">
          <div className="relative">
            <Mail className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-white/70" />
            <input type="email" autoComplete="email" autoFocus aria-label={t(lang, "wg_yourEmail")} aria-invalid={Boolean(error) || undefined} placeholder="you@example.com" value={email}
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
      ) : (
        <div className="mt-6 space-y-4">
          <div className="rounded-2xl border border-emerald-400/40 bg-emerald-400/10 p-4 text-center text-sm leading-relaxed text-white/85">
            {t2(lang, "openEmailTap")}<br />
            {t2(lang, "comeBack")}
            <span className="mt-1 block text-[12px] text-white/70">{t2(lang, "noEmailCheck")}</span>
          </div>
          <button type="button" onClick={sendCode} disabled={busy} className="min-h-11 w-full text-center text-sm font-bold text-white/85 hover:text-white">
            {t2(lang, "resendLink")}
          </button>
          {!showCode ? (
            <button type="button" onClick={() => setShowCode(true)} className="min-h-11 w-full text-center text-sm font-bold text-white/85 hover:underline">
              {t2(lang, "gotCode")}
            </button>
          ) : (
            <form onSubmit={confirm} className="space-y-4">
              <input inputMode="numeric" autoComplete="one-time-code" maxLength={6} value={code} autoFocus aria-invalid={Boolean(error) || undefined} aria-label={t2(lang, "gotCode")}
                onChange={(e) => setCode(e.target.value.replace(/\D/g, ""))} placeholder="• • • • • •"
                className="h-16 w-full rounded-xl border-2 border-emerald-400/50 bg-white/[0.05] text-center text-3xl font-bold tracking-[0.4em] text-white placeholder:text-white/80 focus:outline-none" />
              {error && <p role="alert" className="text-center text-sm font-bold text-rose-300">{error}</p>}
              <button disabled={busy || code.length !== 6} className="font-heading flex h-14 w-full items-center justify-center gap-2 rounded-xl bg-emerald-400 text-base text-[#0a0714] active:scale-95 disabled:opacity-50">
                <Play className="h-5 w-5" /> {busy ? t2(lang, "checking") : t2(lang, "verifyPlay")}
              </button>
            </form>
          )}
          {error && !showCode && <p role="alert" className="text-center text-sm font-bold text-rose-300">{error}</p>}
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
