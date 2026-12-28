// Portal-build stub for "@/lib/supabase" (aliased in vite.portal.config.js).
//
// CrazyGames Basic Launch forbids external login and the portal build must
// make no external requests, so the real Supabase client (URL, publishable
// key, auth, cloud tables) is not bundled at all. Every call resolves
// locally with an offline error; existing callers already treat that as
// "cloud unavailable" and fall back to on-device storage / bots / guest
// play, which is exactly the portal behaviour we want.

const OFFLINE = { message: "portal build: cloud disabled", code: "PORTAL_OFFLINE" };

// Chainable + thenable query builder: .from(t).select().eq().limit() etc.
// all return the builder, and awaiting it resolves { data: null, error }.
function query() {
  const q = new Proxy(function () {}, {
    get(_target, prop) {
      if (prop === "then") {
        return (resolve) => resolve({ data: null, error: OFFLINE });
      }
      if (prop === "catch") return () => q;
      return () => q;
    },
    apply() {
      return q;
    },
  });
  return q;
}

export const SUPABASE_URL = "";
export const magicLinkPromise = Promise.resolve(false);

export const supabase = {
  from: () => query(),
  rpc: () => query(),
  auth: {
    getSession: async () => ({ data: { session: null }, error: null }),
    onAuthStateChange: () => ({ data: { subscription: { unsubscribe() {} } } }),
    setSession: async () => ({ data: { session: null }, error: OFFLINE }),
    exchangeCodeForSession: async () => ({ data: { session: null }, error: OFFLINE }),
    signInWithOtp: async () => ({ data: {}, error: OFFLINE }),
    verifyOtp: async () => ({ data: { session: null }, error: OFFLINE }),
    signOut: async () => ({ error: null }),
  },
};
