// Supabase cloud backend (free tier, EU Ireland): magic-link auth + profiles.
// The publishable key is safe in client code — row-level security ensures
// each signed-in player can only read/write their own profile row.
import { createClient } from "@supabase/supabase-js";

export const SUPABASE_URL = "https://smbdkoticbximbnwsgfj.supabase.co";
const SUPABASE_PUBLISHABLE_KEY = "sb_publishable_f8eeYkYemIntI55N5s4DVw_tWhlabBe";

export const supabase = createClient(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY, {
  // detectSessionInUrl stays OFF: this app uses hash routing (#/register),
  // and Supabase magic links return tokens in the URL hash
  // (#access_token=...&refresh_token=...), which would collide with the
  // router. We parse and consume those tokens manually below, before the
  // router is created (this module loads via the route tree imports).
  auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: false },
});

function cleanUrl() {
  try {
    window.history.replaceState(null, "", window.location.pathname + window.location.search + "#/");
  } catch { /* ignore */ }
}

// Consume a magic-link return: #access_token=..&refresh_token=..&type=magiclink
// (or ?code=.. for PKCE). Runs at module load so the hash router never sees
// the token fragment. AuthContext awaits this promise before getSession().
export const magicLinkPromise = (async () => {
  if (typeof window === "undefined") return false;
  try {
    const hash = window.location.hash.replace(/^#\/?/, "");
    const params = new URLSearchParams(hash);
    const accessToken = params.get("access_token");
    const refreshToken = params.get("refresh_token");
    if (accessToken && refreshToken) {
      cleanUrl();
      const { error } = await supabase.auth.setSession({
        access_token: accessToken,
        refresh_token: refreshToken,
      });
      if (error) throw error;
      return true;
    }
    const authError = params.get("error_description") || params.get("error");
    if (authError && (hash.includes("error=") || hash.includes("error_description="))) {
      cleanUrl();
      void authError; // raw URL text is never shown; use a translated key
      try { window.sessionStorage.setItem("imp10_auth_error", "auth_expired"); } catch { /* ignore */ }
      return false;
    }
    const query = new URLSearchParams(window.location.search);
    const code = query.get("code");
    if (code && /^[A-Za-z0-9._-]{16,}$/.test(code)) {
      const { error } = await supabase.auth.exchangeCodeForSession(code);
      query.delete("code");
      const qs = query.toString();
      try {
        window.history.replaceState(null, "", window.location.pathname + (qs ? "?" + qs : "") + "#/");
      } catch { /* ignore */ }
      if (error) throw error;
      return true;
    }
  } catch (e) {
    console.error("magic link sign-in failed", e);
    try { window.sessionStorage.setItem("imp10_auth_error", "auth_expired"); } catch { /* ignore */ }
  }
  return false;
})();
