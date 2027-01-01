import { useEffect, useRef } from "react";
import { toast } from "sonner";
import { useProfile } from "@/lib/ProfileContext";
import { IS_PORTAL } from "@/lib/portal";
import { presenceChannel, presenceSessionId, GUEST_GIFT_CAPS } from "@/lib/presence";

// v61: announce this player as online (nickname or guest) so the admin
// panel sees who is playing right now, and receive admin prizes sent to
// this session (guest/nickname players; registered use the cloud RPC).
export function PresenceTracker() {
  const { profile, ready, addCurrency } = useProfile();
  const enteredAt = useRef(new Date().toISOString());
  const nick = profile?.nickname || "";
  const registered = Boolean(profile?.registered && profile?.user_id);
  const map = profile?.current_map || 1;
  const best = profile?.best_level || 0;
  useEffect(() => {
    if (IS_PORTAL || !ready) return undefined;
    const ch = presenceChannel();
    const me = presenceSessionId();
    ch.on("broadcast", { event: "admin-prize" }, ({ payload }) => {
      if (!payload || payload.target !== me) return;
      const coins = Math.min(GUEST_GIFT_CAPS.coins, Math.max(0, Math.floor(Number(payload.coins) || 0)));
      const gems = Math.min(GUEST_GIFT_CAPS.gems, Math.max(0, Math.floor(Number(payload.gems) || 0)));
      if (!coins && !gems) return;
      addCurrency({ coins, gems });
      toast.success(`🎁 Admin prize! +${coins} 🪙${gems ? ` +${gems} 💎` : ""}`);
    });
    ch.subscribe(async (status) => {
      if (status === "SUBSCRIBED") {
        await ch.track({ nickname: nick || null, guest: !nick, registered, map, best_level: best, entered_at: enteredAt.current, session: me });
      }
    });
    return () => { ch.untrack().catch(() => {}); ch.unsubscribe().catch(() => {}); };
  }, [ready, nick, registered, map, best, addCurrency]);
  return null;
}
