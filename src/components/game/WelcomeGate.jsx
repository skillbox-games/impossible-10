import { useState } from "react";
import { Mail, Trophy, Percent, Save, Play } from "lucide-react";
import { toast } from "sonner";
import { useAuth } from "@/lib/AuthContext";
import { useProfile } from "@/lib/ProfileContext";
import { normalizeNick } from "@/lib/gameLogic";
import { sendRegistrationEmail } from "@/lib/registrationEmail";

const SEEN_KEY = "imp10_welcome_seen";

/** First thing a new player sees: one clear registration screen. */
export function WelcomeGate() {
  const { user, register } = useAuth();
  const { profile, ready, startProfile } = useProfile();
  const [dismissed, setDismissed] = useState(() => {
    try { return window.localStorage.getItem(SEEN_KEY) === "1"; } catch { return false; }
  });
  const [nick, setNick] = useState("");
  const [email, setEmail] = useState("");
  const [optIn, setOptIn] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  if (!ready || dismissed || user || profile?.registered) return null;

  const close = () => {
    try { window.localStorage.setItem(SEEN_KEY, "1"); } catch { /* ignore */ }
    setDismissed(true);
  };

  const submit = async (e) => {
    e.preventDefault();
    const cleanNick = normalizeNick(nick);
    const cleanEmail = email.trim();
    if (cleanNick.length < 2) { setError("Pick a nickname (at least 2 letters)"); return; }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) { setError("Enter a valid email address"); return; }
    setBusy(true); setError("");
    try {
      await startProfile(cleanNick);
      register(cleanEmail, optIn);
      try {
        await sendRegistrationEmail({ nickname: cleanNick, email: cleanEmail, optIn });
        toast.success("You're in! 🎉 Check your email — we sent you a thank-you message.");
      } catch {
        toast.success("You're in! Tournament unlocked + 10% off the shop for 48 hours 🎉");
      }
      close();
    } finally { setBusy(false); }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-black/85 p-4 backdrop-blur-sm">
      <div className="w-full max-w-sm rounded-3xl border border-emerald-400/30 bg-[#120b24] p-6 shadow-2xl">
        <p className="text-center text-4xl">🎮</p>
        <h2 className="font-heading mt-2 text-center text-2xl leading-tight text-white">
          Welcome to<br /><span className="text-emerald-400">IMPOSSIBLE 10</span>
        </h2>
        <p className="mt-2 text-center text-sm text-white/60">
          10 traps. Only 1% beat Level 10.<br />Register free in 10 seconds:
        </p>

        <ul className="mt-4 space-y-2 rounded-2xl bg-white/[0.04] p-3.5 text-[13px] font-medium text-white/85">
          <li className="flex items-center gap-2.5"><Trophy className="h-4 w-4 shrink-0 text-amber-300" /> Weekly tournament — top 3 win prizes</li>
          <li className="flex items-center gap-2.5"><Percent className="h-4 w-4 shrink-0 text-emerald-300" /> <span><b className="text-emerald-300">10% OFF</b> the shop for 48 hours</span></li>
          <li className="flex items-center gap-2.5"><Save className="h-4 w-4 shrink-0 text-cyan-300" /> Your progress is saved</li>
        </ul>

        <form onSubmit={submit} className="mt-4 space-y-3">
          <div>
            <label htmlFor="wg-nick" className="mb-1 block text-xs font-bold uppercase tracking-wider text-white/50">1 · Your nickname</label>
            <input id="wg-nick" value={nick} onChange={(e) => setNick(e.target.value)} maxLength={16}
              placeholder="e.g. NeonThumb" autoComplete="nickname" autoFocus
              className="h-12 w-full rounded-xl border border-white/15 bg-white/[0.05] px-4 text-base text-white placeholder:text-white/25 focus:border-emerald-400/60 focus:outline-none" />
          </div>
          <div>
            <label htmlFor="wg-email" className="mb-1 block text-xs font-bold uppercase tracking-wider text-white/50">2 · Your email</label>
            <div className="relative">
              <Mail className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-white/40" />
              <input id="wg-email" type="email" value={email} onChange={(e) => setEmail(e.target.value)}
                placeholder="you@example.com" autoComplete="email"
                className="h-12 w-full rounded-xl border border-white/15 bg-white/[0.05] pl-10 pr-3 text-base text-white placeholder:text-white/25 focus:border-emerald-400/60 focus:outline-none" />
            </div>
            <p className="mt-1 text-[11px] text-white/35">We'll email you a thank-you + your bonuses. No spam.</p>
          </div>
          <label className="flex cursor-pointer items-start gap-2.5 text-[12px] leading-snug text-white/55">
            <input type="checkbox" checked={optIn} onChange={(e) => setOptIn(e.target.checked)} className="mt-0.5 h-4 w-4 accent-emerald-500" />
            Email me about updates and tournaments (optional)
          </label>
          {error && <p className="text-sm font-medium text-rose-400">{error}</p>}
          <button disabled={busy}
            className="font-heading flex h-14 w-full items-center justify-center gap-2 rounded-xl bg-emerald-400 text-base text-[#0a0714] transition-all active:scale-95 disabled:opacity-60">
            <Play className="h-5 w-5" /> {busy ? "ONE SECOND…" : "REGISTER FREE & PLAY"}
          </button>
        </form>

        <button onClick={close} className="mt-3 w-full text-center text-[13px] text-white/40 underline-offset-2 hover:text-white/70 hover:underline">
          Play as guest instead
        </button>
      </div>
    </div>
  );
}
