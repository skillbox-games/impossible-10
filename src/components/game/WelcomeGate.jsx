
import { useState } from "react";
import { t, useLang } from "@/lib/i18n";
import { Mail, Trophy, Percent, Save, Play, KeyRound, RotateCcw } from "lucide-react";
import { toast } from "sonner";
import { useAuth } from "@/lib/AuthContext";
import { useProfile } from "@/lib/ProfileContext";
import { normalizeNick } from "@/lib/gameLogic";
import { requestCode, verifyCode, fetchCloudProfile, upsertCloudProfile, normEmail, savePendingRegistration } from "@/lib/account";
import { DISCOUNT_MS } from "@/lib/discount";

// v3 key: players who saw the old gate (or a cached old version) see this new one.
const SEEN_KEY = "imp10_welcome_seen_v32";
export const APP_VERSION = "v5.0";

export function WelcomeGate() {
  const lang = useLang();
  const { user, register, isLoadingAuth } = useAuth();
  const { profile, ready, startProfile, restoreAccount } = useProfile();
  const [dismissed, setDismissed] = useState(() => { try { return window.localStorage.getItem(SEEN_KEY) === "1"; } catch { return false; } });
  const [mode, setMode] = useState("register"); // register | login
  const [step, setStep] = useState("form"); // form | sent
  const [showCode, setShowCode] = useState(false);
  const [nick, setNick] = useState("");
  const [email, setEmail] = useState("");
  const [code, setCode] = useState("");
  const [optIn, setOptIn] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  if (!ready || isLoadingAuth || dismissed || user || profile?.registered) return null;
  const close = () => { try { window.localStorage.setItem(SEEN_KEY, "1"); } catch {} setDismissed(true); };

  const sendCode = async (e) => {
    e?.preventDefault();
    const cleanEmail = normEmail(email);
    const cleanNick = normalizeNick(nick);
    if (mode === "register" && cleanNick.length < 2) { setError("Step 1: pick a nickname (at least 2 letters)"); return; }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) { setError("Step 2: enter a valid email address"); return; }
    setBusy(true); setError("");
    try {
      register(cleanEmail, optIn);
      savePendingRegistration({ nickname: cleanNick || profile?.nickname || "", email: cleanEmail, optIn, mode });
      await requestCode({ email: cleanEmail });
      setStep("sent");
      toast.success("Sign-in link sent! Check your email (also spam).");
    } catch (err) { setError(err?.message || "Could not send the link right now. Check the address and try again."); }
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
        toast.success("Welcome back, " + cloud.nickname + "! Your progress was restored.");
      } else {
        const cleanNick = normalizeNick(nick) || profile?.nickname || "Player";
        const base = profile?.nickname === cleanNick ? profile : await startProfile(cleanNick);
        const full = { ...(base || {}), nickname: cleanNick, email: cleanEmail, user_id: r.user.id, registered: true, marketing_opt_in: optIn,
          shop_discount_until: base?.shop_discount_until || new Date(Date.now() + DISCOUNT_MS).toISOString() };
        await restoreAccount(full);
        upsertCloudProfile(r.user, full).catch(() => {});
        toast.success("You're in! Tournament + 10% off unlocked.");
      }
      close();
    } catch { setError("Something went wrong signing in. Try again."); }
    finally { setBusy(false); }
  };

  const inputCls = "h-12 w-full rounded-xl border border-white/15 bg-white/[0.05] px-4 text-base text-white placeholder:text-white/25 focus:border-emerald-400/60 focus:outline-none";
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-black/90 p-4 backdrop-blur-sm">
      <div className="w-full max-w-sm rounded-3xl border-2 border-emerald-400/40 bg-[#120b24] p-6 shadow-2xl">
        <p className="text-center text-4xl">🎮</p>
        <h2 className="font-heading mt-2 text-center text-[26px] leading-tight text-white">
          {step === "sent" ? <>Check your<br /><span className="text-emerald-400">EMAIL 📧</span></> :
           mode === "login" ? <>Welcome<br /><span className="text-emerald-400">BACK!</span></> :
           <>Welcome to<br /><span className="text-emerald-400">IMPOSSIBLE 10</span></>}
        </h2>
        <p className="mt-2 text-center text-sm leading-relaxed text-white/70">
          {step === "sent" ? <>Check your email and <b className="text-white">tap the sign-in link</b> we sent to<br /><b className="text-emerald-300">{email}</b><br />It brings you back here logged in, progress restored.</> :
           mode === "login" ? "Enter your email, tap the sign-in link we send, and your coins, skins, streak and best level come right back." :
           <>10 brutal traps. Only 1% beat Level 10.<br /><b className="text-white">Register free — no password, ever.</b><br />We email you a sign-in link + a thank-you letter.</>}
        </p>

        {step === "form" && (
          <ul className="mt-4 space-y-2 rounded-2xl bg-white/[0.04] p-3.5 text-[13px] font-medium text-white/85">
            <li className="flex items-center gap-2.5"><Trophy className="h-4 w-4 shrink-0 text-amber-300" /> Tournaments + 1v1 vs real players — win trophies</li>
            <li className="flex items-center gap-2.5"><Percent className="h-4 w-4 shrink-0 text-emerald-300" /> <span><b className="text-emerald-300">10% OFF</b> the shop for 48 hours</span></li>
            <li className="flex items-center gap-2.5"><Save className="h-4 w-4 shrink-0 text-cyan-300" /> Progress saved in the cloud - any device</li>
            <li className="flex items-center gap-2.5"><KeyRound className="h-4 w-4 shrink-0 text-violet-300" /> Sign in with an email link — no password</li>
          </ul>
        )}

        {step === "form" ? (
          <form onSubmit={sendCode} className="mt-4 space-y-3">
            {mode === "register" && (
              <div>
                <label htmlFor="wg-nick" className="mb-1 block text-xs font-bold uppercase tracking-wider text-white/50">{t(lang, "nickname")}</label>
                <input id="wg-nick" value={nick} onChange={(e) => setNick(e.target.value)} maxLength={16} placeholder="e.g. NeonThumb" autoComplete="nickname" autoFocus className={inputCls} />
              </div>
            )}
            <div>
              <label htmlFor="wg-email" className="mb-1 block text-xs font-bold uppercase tracking-wider text-white/50">{mode === "register" ? "Step 2 · Your email" : "Your email"}</label>
              <div className="relative">
                <Mail className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-white/40" />
                <input id="wg-email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="you@example.com" autoComplete="email" className={inputCls + " pl-10"} />
              </div>
              <p className="mt-1 text-sm text-white/40">We send a sign-in link + thank-you email. No spam, no selling data.</p>
            </div>
            {mode === "register" && (
              <label className="flex cursor-pointer items-start gap-2.5 text-[12px] leading-snug text-white/55">
                <input type="checkbox" checked={optIn} onChange={(e) => setOptIn(e.target.checked)} className="mt-0.5 h-4 w-4 accent-emerald-500" />
                Email me about updates and tournaments (optional)
              </label>
            )}
            {error && <p className="text-sm font-medium text-rose-400">{error}</p>}
            <button disabled={busy} className="font-heading flex h-14 w-full items-center justify-center gap-2 rounded-xl bg-emerald-400 text-base text-[#0a0714] active:scale-95 disabled:opacity-60">
              <Mail className="h-5 w-5" /> {busy ? "SENDING LINK…" : mode === "login" ? "EMAIL ME MY SIGN-IN LINK" : "REGISTER FREE — EMAIL MY LINK"}
            </button>
          </form>
        ) : (
          <div className="mt-4 space-y-3">
            <div className="rounded-2xl border border-emerald-400/40 bg-emerald-400/10 p-4 text-center text-sm leading-relaxed text-white/85">
              📧 Open your email and tap <b className="text-emerald-300">"Sign in"</b>.<br />
              You'll come right back here, logged in — progress restored.
              <span className="mt-1 block text-[12px] text-white/45">No email? Check spam/promotions. The link expires soon.</span>
            </div>
            <button type="button" onClick={() => sendCode()} disabled={busy} className="flex w-full items-center justify-center gap-1.5 text-[13px] text-white/50 hover:text-white">
              <RotateCcw className="h-3.5 w-3.5" /> Didn't get it? Resend link
            </button>
            {!showCode ? (
              <button type="button" onClick={() => setShowCode(true)} className="w-full text-center text-[12px] text-white/35 hover:text-white/70 hover:underline">
                Got a 6-digit code instead? Enter it here
              </button>
            ) : (
              <form onSubmit={confirm} className="space-y-3">
                <label htmlFor="wg-code" className="mb-1 block text-center text-xs font-bold uppercase tracking-wider text-white/50">6-digit code from your email</label>
                <input id="wg-code" inputMode="numeric" autoComplete="one-time-code" maxLength={6} value={code}
                  onChange={(e) => setCode(e.target.value.replace(/\D/g, ""))} placeholder="• • • • • •" autoFocus
                  className="h-16 w-full rounded-xl border-2 border-emerald-400/50 bg-white/[0.05] text-center text-3xl font-bold tracking-[0.4em] text-white placeholder:text-white/20 focus:outline-none" />
                {error && <p className="text-center text-sm font-medium text-rose-400">{error}</p>}
                <button disabled={busy || code.length !== 6} className="font-heading flex h-14 w-full items-center justify-center gap-2 rounded-xl bg-emerald-400 text-base text-[#0a0714] active:scale-95 disabled:opacity-50">
                  <Play className="h-5 w-5" /> {busy ? "CHECKING…" : "VERIFY & PLAY"}
                </button>
              </form>
            )}
            {error && !showCode && <p className="text-center text-sm font-medium text-rose-400">{error}</p>}
          </div>
        )}

        <div className="mt-4 flex items-center justify-between text-[13px]">
          <button onClick={() => { setMode(mode === "register" ? "login" : "register"); setStep("form"); setError(""); }} className="text-emerald-300 hover:underline">
            {mode === "register" ? "Already registered? Sign in" : "New here? Register free"}
          </button>
          <button onClick={close} className="text-white/40 hover:text-white/70 hover:underline">Play as guest</button>
        </div>
        <p className="mt-3 text-center text-xs text-white/30">
          By continuing you agree to the <a className="underline" href="#/terms">Terms</a> & <a className="underline" href="#/privacy">Privacy</a> · {APP_VERSION}
        </p>
      </div>
    </div>
  );
}
