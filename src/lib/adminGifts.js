import { supabase } from "@/lib/supabase";

// v45 admin gift distribution to registered players. Server-side only:
// the RPCs check public.admin_users for auth.uid() — the client code
// alone grants nothing. See supabase-admin-gifts-v45.sql.
export async function adminListPlayers() {
  const { data, error } = await supabase.rpc("admin_list_players");
  if (error) throw error;
  return (data || []).map((r) => r.nickname).filter(Boolean);
}

export async function adminSendGift({ nickname, coins, gems, extraLives, cardsEach }) {
  const key = globalThis.crypto?.randomUUID
    ? crypto.randomUUID()
    : `gift-${Date.now()}-${Math.floor(Math.random() * 1e9)}`;
  const { data, error } = await supabase.rpc("admin_send_gift", {
    p_nickname: nickname || null,
    p_coins: Math.max(0, Math.floor(Number(coins) || 0)),
    p_gems: Math.max(0, Math.floor(Number(gems) || 0)),
    p_extra_lives: Math.max(0, Math.floor(Number(extraLives) || 0)),
    p_cards_each: Math.max(0, Math.floor(Number(cardsEach) || 0)),
    p_key: key,
  });
  if (error) throw error;
  return Number(data) || 0; // recipients
}
