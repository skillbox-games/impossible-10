// Accessibility preferences + helpers (v22.4).
// Large text is a device preference first (localStorage, works for guests
// before a profile exists) and is mirrored into the profile when signed in.
// Reduced motion honours BOTH the in-game animations toggle and the OS
// prefers-reduced-motion setting — either one turns juice off.
export const LARGE_TEXT_KEY = "imp10_large_text";

export function getLargeText() {
  try { return window.localStorage.getItem(LARGE_TEXT_KEY) === "1"; }
  catch { return false; }
}

export function setLargeText(on) {
  try { window.localStorage.setItem(LARGE_TEXT_KEY, on ? "1" : "0"); }
  catch { /* storage unavailable — still apply for this session */ }
  applyLargeText(on);
}

export function applyLargeText(on = getLargeText()) {
  if (typeof document === "undefined") return;
  document.documentElement.dataset.text = on ? "large" : "normal";
}

export function prefersReducedMotion() {
  try {
    return typeof window !== "undefined"
      && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  } catch { return false; }
}

/** Confetti/shake/flash gate: in-game toggle AND OS setting must allow it. */
export function motionOk(profile) {
  return profile?.animations_on !== false && !prefersReducedMotion();
}

/** Run once at startup: large text, reduced-motion flag for CSS, and a
 *  keyboard-modality flag so focus management only kicks in for people
 *  actually using a keyboard (never steals focus from touch/mouse). */
export function applyA11yPrefs() {
  if (typeof window === "undefined") return;
  applyLargeText();
  const root = document.documentElement;
  const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
  const syncMotion = () => { root.dataset.reducedMotion = mq.matches ? "1" : "0"; };
  syncMotion();
  mq.addEventListener?.("change", syncMotion);
  window.addEventListener("keydown", (e) => {
    if (e.key === "Tab" || e.key.startsWith("Arrow")) root.dataset.kbd = "1";
  }, { passive: true });
  window.addEventListener("pointerdown", () => { root.dataset.kbd = "0"; }, { passive: true });
}
