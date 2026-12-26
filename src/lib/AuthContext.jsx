import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { supabase, magicLinkPromise } from "@/lib/supabase";
import { toast } from "sonner";
import { signOutCloud, rememberRegisteredEmail } from "@/lib/account";
import { getLang, t } from "@/lib/i18n";
import { t4 } from "@/lib/i18n4";

const AuthContext = createContext(null);
const MARKETING_KEY = "imp10_marketing_opt_in";

function toUser(sessionUser) {
  if (sessionUser?.email) rememberRegisteredEmail(sessionUser.email);
  return sessionUser ? { id: sessionUser.id, email: sessionUser.email || "" } : null;
}

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [isLoadingAuth, setIsLoadingAuth] = useState(true);

  useEffect(() => {
    let alive = true;
    magicLinkPromise
      .then((viaLink) => {
        if (viaLink) toast.success(t(getLang()||"en","wg_welcomeBackToast"));
        try {
          const err = window.sessionStorage.getItem("imp10_auth_error");
          if (err) { window.sessionStorage.removeItem("imp10_auth_error"); toast.error(t4(getLang() || "en", "auth_expired")); }
        } catch { /* ignore */ }
        return supabase.auth.getSession();
      })
      .then(({ data }) => { if (alive) { setUser(toUser(data.session?.user)); setIsLoadingAuth(false); } })
      .catch(() => { if (alive) setIsLoadingAuth(false); });
    const { data: sub } = supabase.auth.onAuthStateChange((_event, session) => {
      setUser(toUser(session?.user));
      setIsLoadingAuth(false);
    });
    return () => { alive = false; sub.subscription.unsubscribe(); };
  }, []);

  // Records the marketing choice locally; the actual account is created by
  // Supabase when the magic link is tapped (see WelcomeGate / register).
  const register = useCallback((email, optIn) => {
    try { window.localStorage.setItem(MARKETING_KEY, optIn ? "1" : "0"); } catch { /* ignore */ }
    return { email: (email || "").trim() };
  }, []);

  // Ends the Supabase session and clears session/registered flags
  // (signOutCloud), so login and new registration both open again.
  // Settings pairs this with ProfileContext.detachAccount(), which
  // flushes progress to the cloud and wipes the local profile copy.
  const logout = useCallback(async () => {
    await signOutCloud();
    setUser(null);
  }, []);

  const value = useMemo(() => ({
    user, isAuthenticated: !!user, isLoadingAuth, authError: null,
    register, logout, refresh: () => {},
    navigateToLogin: () => { window.location.hash = "#/register"; },
  }), [user, isLoadingAuth, register, logout]);
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}
export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used within <AuthProvider>");
  return ctx;
}
