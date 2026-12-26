import { Link } from "@tanstack/react-router";
import { Sparkles, UserPlus } from "lucide-react";
import { t, useLang } from "@/lib/i18n";

/** Free-account CTA: guests keep playing, registration unlocks saving + tournaments. */
export function RegisterPrompt({ context, className = "" }) {
  const lang = useLang();
  return (
    <div
      className={`rounded-2xl border border-cyan-400/30 bg-cyan-400/[0.07] p-4 text-left ${className}`}
    >
      <div className="flex items-center gap-2">
        <UserPlus className="h-4 w-4 shrink-0 text-cyan-300" />
        <p className="text-sm font-bold uppercase tracking-[0.22em] text-cyan-300">
          {t(lang, "reg_freeOptional")}
        </p>
      </div>
      <p className="mt-2 text-sm font-bold text-white">{t(lang, "reg_saveProgress")}</p>
      <p className="mt-1 text-sm leading-relaxed text-white/50">
        {context || t(lang, "reg_defaultContext")}
      </p>
      <Link
        to="/register"
        className="mt-3 flex h-11 items-center justify-center gap-1.5 rounded-xl bg-cyan-400 text-[12px] font-bold uppercase tracking-wider text-[#04121a] active:scale-95"
      >
        <Sparkles className="h-4 w-4" /> {t(lang, "reg_registerFree")}
      </Link>
      <p className="mt-2 text-center text-xs text-white/35">
        {t(lang, "reg_discountNote")}
      </p>
    </div>
  );
}

export default RegisterPrompt;