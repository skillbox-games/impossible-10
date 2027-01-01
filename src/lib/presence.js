import { supabase } from "@/lib/supabase";
// v61 live presence via Supabase Realtime (public channel, no table).
// Only nickname/guest + map/best level + entry time are shared — never
// email, IP or raw device id. Session id is random per tab.
export const PRESENCE_CHANNEL = "trap-town-presence-v61";
let sessionId = null;
export function presenceSessionId() {
  if (sessionId) return sessionId;
  try {
    sessionId = sessionStorage.getItem("imp10_presence_session");
    if (!sessionId) {
      sessionId = crypto.randomUUID ? crypto.randomUUID() : `s-${Date.now()}-${Math.random().toString(36).slice(2)}`;
      sessionStorage.setItem("imp10_presence_session", sessionId);
    }
  } catch { sessionId = `s-${Date.now()}-${Math.random().toString(36).slice(2)}`; }
  return sessionId;
}
export function presenceChannel() {
  return supabase.channel(PRESENCE_CHANNEL, { config: { presence: { key: presenceSessionId() }, broadcast: { self: false } } });
}
// Guest/nickname prize caps (broadcast is client-trusted like the rest
// of the coin economy; registered prizes use the secure RPC instead).
export const GUEST_GIFT_CAPS = { coins: 5000, gems: 50 };
