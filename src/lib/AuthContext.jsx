import { createContext, useCallback, useContext, useMemo, useState } from "react";
const AuthContext = createContext(null);
const KEY = "imp10_account";
function loadUser() { try { return JSON.parse(window.localStorage.getItem(KEY) || "null"); } catch { return null; } }
export function AuthProvider({ children }) {
  const [user, setUser] = useState(loadUser);
  const register = useCallback((email, optIn) => {
    const u = { id: "local_" + email.toLowerCase(), email: email.trim() };
    try {
      window.localStorage.setItem(KEY, JSON.stringify(u));
      window.localStorage.setItem("imp10_marketing_opt_in", optIn ? "1" : "0");
    } catch { /* ignore */ }
    setUser(u);
    return u;
  }, []);
  const logout = useCallback(() => {
    try { window.localStorage.removeItem(KEY); } catch { /* ignore */ }
    setUser(null);
  }, []);
  const value = useMemo(() => ({
    user, isAuthenticated: !!user, isLoadingAuth: false, authError: null,
    register, logout, refresh: () => {},
    navigateToLogin: () => { window.location.hash = "#/register"; },
  }), [user, register, logout]);
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}
export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used within <AuthProvider>");
  return ctx;
}
