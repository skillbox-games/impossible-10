// Supabase cloud backend (free tier, EU Ireland): email-code auth + profiles.
// The publishable key is safe in client code — row-level security ensures
// each signed-in player can only read/write their own profile row.
import { createClient } from "@supabase/supabase-js";

export const SUPABASE_URL = "https://smbdkoticbximbnwsgfj.supabase.co";
const SUPABASE_PUBLISHABLE_KEY = "sb_publishable_f8eeYkYemIntI55N5s4DVw_tWhlabBe";

export const supabase = createClient(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY, {
  auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: false },
});
