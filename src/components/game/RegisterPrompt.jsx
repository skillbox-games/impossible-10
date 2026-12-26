import { Link } from "@tanstack/react-router";
import { Sparkles, UserPlus } from "lucide-react";

/** Free-account CTA: guests keep playing, registration unlocks saving + tournaments. */
export function RegisterPrompt({ context, className = "" }) {
  return (
    <div
      className={`rounded-2xl border border-cyan-400/30 bg-cyan-400/[0.07] p-4 text-left ${className}`}
    >
      <div className="flex items-center gap-2">
        <UserPlus className="h-4 w-4 shrink-0 text-cyan-300" />
        <p className="text-[9px] font-bold uppercase tracking-[0.22em] text-cyan-300">
          Free account · optional
        </p>
      </div>
      <p className="mt-2 text-sm font-bold text-white">Save your progress</p>
      <p className="mt-1 text-[11px] leading-relaxed text-white/50">
        {context ||
          "Register to keep your progress, enter the weekly tournament and win prizes. You can always keep playing as a guest."}
      </p>
      <Link
        to="/register"
        className="mt-3 flex h-11 items-center justify-center gap-1.5 rounded-xl bg-cyan-400 text-[12px] font-bold uppercase tracking-wider text-[#04121a] active:scale-95"
      >
        <Sparkles className="h-4 w-4" /> Register free
      </Link>
      <p className="mt-2 text-center text-[10px] text-white/35">
        10% off the whole shop for 48 hours · no card
      </p>
    </div>
  );
}

export default RegisterPrompt;