import { useState } from "react";
import { Link, createFileRoute, useNavigate } from "@tanstack/react-router";
import { Mail, Trophy, Percent, Bell } from "lucide-react";
import { toast } from "sonner";
import { useAuth } from "@/lib/AuthContext";
import { useProfile } from "@/lib/ProfileContext";
import { sendRegistrationEmail } from "@/lib/registrationEmail";

export const Route = createFileRoute("/register")({ component: RegisterPage });

function RegisterPage() {
  const { register } = useAuth();
  const { profile } = useProfile();
  const navigate = useNavigate();
  const [email, setEmail] = useState("");
  const [optIn, setOptIn] = useState(false);
  const [error, setError] = useState("");

  const submit = (e) => {
    e.preventDefault();
    const clean = email.trim();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(clean)) { setError("Enter a valid email address"); return; }
    register(clean, optIn);
    sendRegistrationEmail({ nickname: profile?.nickname || "Player", email: clean, optIn })
      .then(() => toast.success("You're in! 🎉 Check your email — thank-you message sent."))
      .catch(() => toast.success("You're in! Tournament unlocked + 10% off the shop for 48 hours 🎉"));
    navigate({ to: "/tournament" });
  };

  return (
    <div className="mx-auto flex min-h-screen w-full max-w-md flex-col justify-center px-5 py-10">
      <h1 className="font-heading text-3xl text-white">Join the tournament</h1>
      <p className="mt-2 text-sm text-white/60">Guests play free forever. Registering with your email unlocks:</p>
      <ul className="mt-4 space-y-2 text-sm text-white/80">
        <li className="flex items-center gap-2"><Trophy className="h-4 w-4 text-amber-300" /> Weekly tournament — top 3 win in-game prizes</li>
        <li className="flex items-center gap-2"><Percent className="h-4 w-4 text-emerald-300" /> <span><b className="text-emerald-300">10% OFF the whole shop for 48 hours</b></span></li>
        <li className="flex items-center gap-2"><Bell className="h-4 w-4 text-cyan-300" /> Optional update emails (only if you tick the box)</li>
      </ul>
      {profile?.registered ? (
        <p className="mt-6 rounded-xl border border-emerald-400/40 bg-emerald-400/10 p-4 text-sm text-emerald-200">
          Already registered as {profile.email}. Your 10% / 48h discount is active in the shop.
        </p>
      ) : (
        <form onSubmit={submit} className="mt-6 space-y-4">
          <div className="relative">
            <Mail className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-white/40" />
            <input type="email" autoComplete="email" autoFocus placeholder="you@example.com" value={email}
              onChange={(e) => setEmail(e.target.value)} required
              className="h-12 w-full rounded-xl border border-white/15 bg-white/[0.05] pl-10 pr-3 text-white placeholder:text-white/25 focus:border-emerald-400/60 focus:outline-none" />
          </div>
          <label className="flex cursor-pointer items-start gap-3 rounded-xl border border-white/10 bg-white/[0.03] p-3">
            <input type="checkbox" checked={optIn} onChange={(e) => setOptIn(e.target.checked)} className="mt-0.5 h-4 w-4 accent-emerald-500" />
            <span className="text-[13px] leading-snug text-white/60">Email me about updates, new traps and tournaments. Unsubscribe anytime.</span>
          </label>
          {error && <p className="text-sm text-rose-400">{error}</p>}
          <button className="font-heading h-14 w-full rounded-xl bg-emerald-400 text-base text-[#0a0714] transition-all active:scale-95">
            REGISTER FREE — 10% OFF SHOP · 48H
          </button>
          <p className="text-center text-[11px] leading-relaxed text-white/40">
            By registering you agree to the <Link to="/terms" className="text-emerald-300 hover:underline">Terms</Link> and{" "}
            <Link to="/privacy" className="text-emerald-300 hover:underline">Privacy Policy</Link>. No spam, no selling your data.
          </p>
        </form>
      )}
      <Link to="/" className="mt-6 text-center text-sm text-emerald-300 hover:underline">Keep playing as a guest</Link>
    </div>
  );
}
