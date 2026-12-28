// v53: guests get 3 games, then must register (free) to keep playing.
// Counter is stored on-device and seeded from profile.games_played so
// existing guests who already played 3+ are gated too. Honest limit:
// clearing site data resets the counter (client-side gate, like the
// coin economy) — registration is what saves progress for real.
import { IS_PORTAL } from "./portal.js";

export const GUEST_GAME_LIMIT = 3;
const KEY = "imp10_guest_games";
export function guestGamesPlayed(profile) {
  let stored = 0;
  try { stored = Math.max(0, Math.floor(Number(window.localStorage.getItem(KEY)) || 0)); } catch { /* ignore */ }
  return Math.max(stored, Math.floor(Number(profile?.games_played) || 0));
}
export function guestGateBlocked(profile, registered) {
  // Portal build is guest-only: never wall a portal player behind login.
  if (IS_PORTAL) return false;
  return !registered && guestGamesPlayed(profile) >= GUEST_GAME_LIMIT;
}
export function countGuestGame(profile) {
  const next = guestGamesPlayed(profile) + 1;
  try { window.localStorage.setItem(KEY, String(next)); } catch { /* ignore */ }
  return next;
}
