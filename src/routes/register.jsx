import { useState } from "react";
import { Link, createFileRoute, useNavigate } from "@tanstack/react-router";
import { Mail, Trophy, Percent, Bell, Play } from "lucide-react";
import { toast } from "sonner";
import { useAuth } from "@/lib/AuthContext";
import { useProfile } from "@/lib/ProfileContext";
import { requestCode, verifyCode, fetchCloudProfile, normEmail, savePendingRegistration } from "@/lib/account";

export const Route = createFileRoute("/register")({ component: RegisterPage });

function RegisterPage() {
  const { register } = useAuth();
  const { profile } = useProfile();
  const navigate = useNavigate();
  const [email, setEmail] = useState("");
  const [code, setCode] = useState("");
  const [step, setStep] = useState("form"); // form | sent
  const [showCode, setShowCode] = useState(false);
  const [optIn, setOptIn] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const sendCode = async (e) => {
    e.preventDefault();
    const clean = normEmail(email);
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(clean)) { setError("Enter a valid email address"); return; }
    setBusy(true); setError("");
    try {
      register(clean, optIn);
      savePendingRegistration({ nickname: profile?.nickname || "", email: clean, optIn, mode: "register" });
      await requestCode({ email: clean });
      setStep("sent");
      toast.success("Sign-in link sent! Check your email (also spam).");
    } catch (err) { setError(err?.message || "Could not send the link. Try again."); }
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
        toast.success("You're in! Tournament + 10% off unlocked.");
      } else {
        toast.success("Welcome back! Your progress was restored.");
      }
      navigate({ to: "/tournament" });
    } catch { setError("Something went wrong signing in. Try again."); }
    finally { setBusy(false); }
  };

  const inputCls = "h-12 w-full rounded-xl border border-white/15 bg-white/[0.05] px-4 text-white placeholder:text-white/25 focus:border-emerald-400/60 focus:outline-none";
  return (
    <div className="mx-auto flex min-h-screen w-full max-w-md flex-col justify-center px-5 py-10">
      <div className="arena-banner px-4 py-5 text-center"><div className="animate-bounce-soft relative text-5xl">🏆</div><h1 className="font-heading text-outline relative mt-1 text-3xl font-extrabold text-white">{step === "sent" ? "Check your email" : "Join the tournament"}</h1></div>
      <p className="mt-2 text-sm text-white/60">
        {step === "sent"
          ? <>Check your email and <b className="text-white">tap the sign-in link</b> we sent to <b className="text-emerald-300">{email}</b>. It brings you back here logged in, progress restored.</>
          : "Guests play free forever. Registering with your email unlocks:"}
      </p>
      {step === "form" && (
        <ul className="mt-4 space-y-2 text-sm text-white/80">
          <li className="flex items-center gap-2"><Trophy className="h-4 w-4 text-amber-300" /> Knockout tournaments + 1v1 vs real players — win coins, gems & trophies</li>
          <li className="flex items-center gap-2"><Percent className="h-4 w-4 text-emerald-300" /> <span><b className="text-emerald-300">10% OFF the whole shop for 48 hours</b></span></li>
          <li className="flex items-center gap-2"><Bell className="h-4 w-4 text-cyan-300" /> Progress saved in the cloud, restored on any device</li>
        </ul>
      )}
      {profile?.registered ? (
        <p className="mt-6 rounded-xl border border-emerald-400/40 bg-emerald-400/10 p-4 text-sm text-emerald-200">
          Already registered as {profile.email}. Your progress is saved in the cloud.
        </p>
      ) : step === "form" ? (
        <form onSubmit={sendCode} className="mt-6 space-y-4">
          <div className="relative">
            <Mail className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-white/40" />
            <input type="email" autoComplete="email" autoFocus placeholder="you@example.com" value={email}
              onChange={(e) => setEmail(e.target.value)} required className={inputCls + " pl-10"} />
          </div>
          <label className="flex cursor-pointer items-start gap-3 rounded-xl border border-white/10 bg-white/[0.03] p-3">
            <input type="checkbox" checked={optIn} onChange={(e) => setOptIn(e.target.checked)} className="mt-0.5 h-4 w-4 accent-emerald-500" />
            <span className="text-[13px] leading-snug text-white/60">Email me about updates, new traps and tournaments. Unsubscribe anytime.</span>
          </label>
          {error && <p className="text-sm text-rose-400">{error}</p>}
          <button disabled={busy} className="btn-3d btn-green h-14 w-full text-lg">
            {busy ? "SENDING LINK…" : "REGISTER FREE — EMAIL MY LINK"}
          </button>
          <p className="text-center text-sm leading-relaxed text-white/40">
            By registering you agree to the <Link to="/terms" className="text-emerald-300 hover:underline">Terms</Link> and{" "}
            <Link to="/privacy" className="text-emerald-300 hover:underline">Privacy Policy</Link>. No spam, no selling your data.
          </p>
        </form>
      ) : (
        <div className="mt-6 space-y-4">
          <div className="rounded-2xl border border-emerald-400/40 bg-emerald-400/10 p-4 text-center text-sm leading-relaxed text-white/85">
            📧 Open your email and tap <b className="text-emerald-300">"Sign in"</b>.<br />
            You'll come right back here, logged in — progress restored.
            <span className="mt-1 block text-[12px] text-white/45">No email? Check spam/promotions. The link expires soon.</span>
          </div>
          <button type="button" onClick={sendCode} disabled={busy} className="w-full text-center text-[13px] text-white/50 hover:text-white">
            Didn't get it? Resend link
          </button>
          {!showCode ? (
            <button type="button" onClick={() => setShowCode(true)} className="w-full text-center text-[12px] text-white/35 hover:text-white/70 hover:underline">
              Got a 6-digit code instead? Enter it here
            </button>
          ) : (
            <form onSubmit={confirm} className="space-y-4">
              <input inputMode="numeric" autoComplete="one-time-code" maxLength={6} value={code} autoFocus
                onChange={(e) => setCode(e.target.value.replace(/\D/g, ""))} placeholder="• • • • • •"
                className="h-16 w-full rounded-xl border-2 border-emerald-400/50 bg-white/[0.05] text-center text-3xl font-bold tracking-[0.4em] text-white placeholder:text-white/20 focus:outline-none" />
              {error && <p className="text-center text-sm text-rose-400">{error}</p>}
              <button disabled={busy || code.length !== 6} className="font-heading flex h-14 w-full items-center justify-center gap-2 rounded-xl bg-emerald-400 text-base text-[#0a0714] active:scale-95 disabled:opacity-50">
                <Play className="h-5 w-5" /> {busy ? "CHECKING…" : "VERIFY & PLAY"}
              </button>
            </form>
          )}
          {error && !showCode && <p className="text-center text-sm text-rose-400">{error}</p>}
        </div>
      )}
      <Link to="/" className="mt-6 text-center text-sm text-emerald-300 hover:underline">Keep playing as a guest</Link>
    </div>
  );
}
