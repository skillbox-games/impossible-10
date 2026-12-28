// Portal build flag (CrazyGames Basic Launch fork).
//
// The open-web build never sets VITE_PORTAL, so IS_PORTAL is false and
// every gate below is inert there. vite.portal.config.js defines
// import.meta.env?.VITE_PORTAL = "crazygames" at build time, so Rollup
// can dead-code-eliminate the gated branches from the portal bundle.
//
// Portal rules encoded here / in the gated call sites:
// - guest-only, unlimited guest games (no email login, no register wall)
// - no group chat / friends / tournaments / 1v1 (account-backed modes)
// - no social/share/invite links, no PWA install prompt, no premium $ packs
// - no external ads / fake rewarded promo (Basic Launch: monetization off)
// - no external requests: Supabase is aliased to an offline stub in the
//   portal config, fonts/AdSense/FormSubmit/ipwho are stripped there too.
export const IS_PORTAL = import.meta.env?.VITE_PORTAL === "crazygames";
export const PORTAL_NAME = IS_PORTAL ? "crazygames" : "";

// CrazyGames HTML5 SDK v3 (optional for Basic Launch, required for Full).
// Loaded by the portal index.html transform; every call is best-effort so
// the game also runs standalone (local QA, SDK blocked, ad-blocker, ...).
let sdkReady = null;
let inGameplay = false;

function sdk() {
  try {
    return typeof window !== "undefined" ? window.CrazyGames?.SDK : null;
  } catch {
    return null;
  }
}

export function initPortal() {
  if (!IS_PORTAL || sdkReady) return sdkReady;
  sdkReady = (async () => {
    const s = sdk();
    if (!s) return false;
    try {
      await s.init();
      s.game?.loadingStart?.();
      // The bundle is already parsed when main.jsx runs; loading is done
      // as soon as React mounts, which is effectively now.
      s.game?.loadingStop?.();
      syncGameplay();
      return true;
    } catch {
      return false;
    }
  })();
  if (typeof window !== "undefined") {
    window.addEventListener("hashchange", syncGameplay);
  }
  return sdkReady;
}

// gameplayStart on entering a run (#/play), gameplayStop everywhere else.
// Never fires twice in a row.
function syncGameplay() {
  if (!IS_PORTAL) return;
  const playing = typeof window !== "undefined" && window.location.hash.startsWith("#/play");
  if (playing === inGameplay) return;
  inGameplay = playing;
  try {
    if (playing) sdk()?.game?.gameplayStart?.();
    else sdk()?.game?.gameplayStop?.();
  } catch { /* SDK is optional in Basic Launch */ }
}
