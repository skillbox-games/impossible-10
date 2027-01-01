import { Link } from "@tanstack/react-router";
import { Sparkles, UserPlus } from "lucide-react";
import { t, useLang } from "@/lib/i18n";
import { useAuth } from "@/lib/AuthContext";
import { useProfile } from "@/lib/ProfileContext";
import { hasKnownAccount } from "@/lib/account";

function hasStoredSession() {
  try {
    for (let i = 0; i < window.localStorage.length; i++) {
      const k = window.localStorage.key(i) || "";
      if (/^sb-.*-auth-token$/.test(k) && window.localStorage.getItem(k)) return true;
    }
  } catch { /* ignore */ }
  return false;
}

/** Free-account CTA: guests keep playing, registration unlocks saving + tournaments. */
export function RegisterPrompt({ context, className = "" }) {
  const lang = useLang();
  const { user, isLoadingAuth } = useAuth();
  const { profile } = useProfile();
  // v14: never show to registered players — live session, profile flags,
  // stored Supabase session, or while auth is still resolving.
  if (isLoadingAuth || user || profile?.user_id || profile?.registered || profile?.email || hasStoredSession() || hasKnownAccount()) return null;
  return (
    <div
      className={`rounded-2xl border border-cyan-400/30 bg-cyan-400/[0.07] p-4 text-left ${className}`}
    >
      <div className="flex items-center gap-2">
        <UserPlus className="h-4 w-4 shrink-0 text-cyan-300" />
        <p className="text-sm font-bold uppercase tracking-[0.22em] text-cyan-300">
          {lang === "he" ? "🎉 100% בחינם · בלי כרטיס · 10 שניות" : "🎉 100% FREE · No card · 10 seconds"}
        </p>
      </div>
      <p className="mt-2 text-sm font-bold text-white">{t(lang, "reg_saveProgress")}</p>
      <p className="mt-1 text-sm leading-relaxed text-white/75">
        {context || t(lang, "reg_defaultContext")}
      </p>
      <Link
        to="/register"
        className="mt-3 flex h-11 items-center justify-center gap-1.5 rounded-xl bg-cyan-400 text-[12px] font-bold uppercase tracking-wider text-[#04121a] active:scale-95"
      >
        <Sparkles className="h-4 w-4" /> {lang === "he" ? "הירשם בחינם — רק כינוי!" : "REGISTER FREE — just a nickname!"}
      </Link>
      <p className="mt-2 text-center text-xs text-white/70">
        {t(lang, "reg_discountNote")}
      </p>
    </div>
  );
}

export default RegisterPrompt;