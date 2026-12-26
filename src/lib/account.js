// Real cloud accounts via Supabase Auth email OTP. No password is ever
// asked for or stored by the game. Progress lives in the `profiles` table
// (row-level security: each player only sees their own row), so signing in
// with the same email on ANY device restores coins/gems/skins/streak/etc.
import { supabase } from "@/lib/supabase";

export const normEmail = (e) => (e || "").trim().toLowerCase();

const PENDING_KEY = "imp10_pending_reg";
const KNOWN_EMAIL_KEY = "imp10_registered_email";
export const ALREADY_REGISTERED = "ALREADY_REGISTERED";
export const NO_ACCOUNT = "NO_ACCOUNT";

/** Permanent on-device record that this device already has an account.
 *  Once set, register UI is hidden everywhere and only login is offered,
 *  so nobody can register again and again from the same device. */
export function rememberRegisteredEmail(email) {
  const clean = normEmail(email);
  if (!clean) return;
  try { window.localStorage.setItem(KNOWN_EMAIL_KEY, clean); } catch { /* ignore */ }
}
export function getKnownRegisteredEmail() {
  try {
    const known = normEmail(window.localStorage.getItem(KNOWN_EMAIL_KEY) || "");
    if (known) return known;
    // Stored Supabase session = already registered, even if the flag is missing.
    for (let i = 0; i < window.localStorage.length; i++) {
      const k = window.localStorage.key(i) || "";
      if (/^sb-.*-auth-token$/.test(k)) {
        const raw = window.localStorage.getItem(k);
        if (!raw) continue;
        try {
          const v = JSON.parse(raw);
          const email = normEmail(v?.user?.email || v?.currentSession?.user?.email || "");
          if (email) { rememberRegisteredEmail(email); return email; }
        } catch { /* ignore */ }
        return "registered";
      }
    }
  } catch { /* ignore */ }
  return "";
}
export function hasKnownAccount() { return Boolean(getKnownRegisteredEmail()); }

function alreadyError(email) {
  const e = new Error(`Already registered${email && email !== "registered" ? " as " + email : ""}. Log in instead — your progress will be restored.`);
  e.code = ALREADY_REGISTERED; e.email = email || "";
  return e;
}

/** Server-side duplicate check (one account per email, any device).
 *  Returns true/false, or null when the RPC is not installed yet. */
export async function checkEmailRegistered(email) {
  try {
    const { data, error } = await supabase.rpc("email_has_account", { p_email: normEmail(email) });
    if (error) return null;
    return Boolean(data);
  } catch { return null; }
}

/** Remember nickname/opt-in across the magic-link redirect (even another device tab). */
export function savePendingRegistration({ nickname, email, optIn, mode }) {
  try {
    window.localStorage.setItem(PENDING_KEY, JSON.stringify({
      nickname: nickname || "", email: normEmail(email), optIn: Boolean(optIn),
      mode: mode || "register", ts: Date.now(),
    }));
  } catch { /* ignore */ }
}
export function loadPendingRegistration() {
  try {
    const raw = window.localStorage.getItem(PENDING_KEY);
    if (!raw) return null;
    const v = JSON.parse(raw);
    if (!v || Date.now() - (v.ts || 0) > 24 * 3600 * 1000) return null;
    return v;
  } catch { return null; }
}
export function clearPendingRegistration() {
  try { window.localStorage.removeItem(PENDING_KEY); } catch { /* ignore */ }
}

/** Ask Supabase to email a magic sign-in link. Creates the account if new.
 *  The link returns to the game, which consumes the session from the URL. */
export async function requestCode({ email, mode = "register" }) {
  const clean = normEmail(email);
  if (mode === "register") {
    // One account per device + per email: block duplicate signups clearly.
    const known = getKnownRegisteredEmail();
    if (known) throw alreadyError(known);
    if (await checkEmailRegistered(clean)) throw alreadyError(clean);
  }
  // Client-side rate limit on top of Supabase's own: one link per minute.
  try {
    const last = Number(window.localStorage.getItem("imp10_otp_last") || 0);
    if (Date.now() - last < 60000) throw new Error("Wait a minute before requesting another link.");
    window.localStorage.setItem("imp10_otp_last", String(Date.now()));
  } catch (e) { if (e.message?.startsWith("Wait")) throw e; }
  const { error } = await supabase.auth.signInWithOtp({
    email: clean,
    options: { shouldCreateUser: mode !== "login", emailRedirectTo: "https://skillbox-games.github.io/trap-town-10/" },
  });
  if (error) {
    const msg = (error.message || "").toLowerCase();
    if (mode === "login" && (msg.includes("signups not allowed") || msg.includes("user not found") || msg.includes("not found"))) {
      const e = new Error("No account with this email yet. Register first — it is free.");
      e.code = NO_ACCOUNT; throw e;
    }
    throw new Error(friendlyAuthError(error));
  }
  return true;
}

/** Verify the 6-digit code; on success a Supabase session exists. */
export async function verifyCode(email, code) {
  const { data, error } = await supabase.auth.verifyOtp({
    email: normEmail(email),
    token: (code || "").trim(),
    type: "email",
  });
  if (error || !data?.user) {
    return { ok: false, error: friendlyAuthError(error) || "Wrong code. Check your email and try again." };
  }
  rememberRegisteredEmail(data.user.email || email);
  return { ok: true, user: { id: data.user.id, email: data.user.email || normEmail(email) } };
}

function friendlyAuthError(error) {
  const msg = (error?.message || "").toLowerCase();
  if (msg.includes("rate") || msg.includes("too many") || error?.status === 429)
    return "Too many links requested. Wait a minute and try again.";
  if (msg.includes("expired")) return "That link/code expired. Request a new one.";
  if (msg.includes("invalid") || msg.includes("token")) return "Wrong code. Check your email and try again.";
  if (msg.includes("email")) return "That email address was not accepted. Check it and try again.";
  return error?.message || "";
}

/** Load the cloud profile row for a signed-in user, or null if none yet. */
export async function fetchCloudProfile(userId) {
  const { data, error } = await supabase
    .from("profiles")
    .select("user_id,email,nickname,marketing_opt_in,progress,updated_at")
    .eq("user_id", userId)
    .maybeSingle();
  if (error) throw error;
  if (data?.email) rememberRegisteredEmail(data.email);
  return data || null;
}

/** Create/update the cloud profile row with the full game progress. */
export async function upsertCloudProfile(user, profile) {
  if (!user?.id || !profile?.nickname) return null;
  const row = {
    user_id: user.id,
    email: normEmail(user.email || profile.email || ""),
    nickname: profile.nickname,
    marketing_opt_in: Boolean(profile.marketing_opt_in),
    progress: profile,
    updated_at: new Date().toISOString(),
  };
  const { data, error } = await supabase
    .from("profiles")
    .upsert(row, { onConflict: "user_id" })
    .select()
    .single();
  if (error) throw error;
  return data;
}

/** Delete the cloud profile row (progress + registration record). */
export async function deleteCloudProfile(userId) {
  if (!userId) return true;
  const { error } = await supabase.from("profiles").delete().eq("user_id", userId);
  if (error) throw error;
  return true;
}

export async function signOutCloud() {
  try { await supabase.auth.signOut(); } catch { /* already signed out */ }
}
