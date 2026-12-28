// Real cloud accounts via Supabase Auth magic link. No password or code is ever
// asked for or stored by the game. Progress lives in the `profiles` table
// (row-level security: each player only sees their own row), so signing in
// with the same email on ANY device restores coins/gems/skins/streak/etc.
import { supabase } from "@/lib/supabase";
import { getLang } from "@/lib/i18n";
import { t4 } from "@/lib/i18n4";
import { readOrCreateDeviceId, sha256Hex } from "@/lib/visitor";
import { IS_PORTAL } from "./portal.js";
const at = (key) => t4(getLang() || "en", key);

export const normEmail = (e) => (e || "").trim().toLowerCase();

const PENDING_KEY = "imp10_pending_reg";
const KNOWN_EMAIL_KEY = "imp10_registered_email";
export const ALREADY_REGISTERED = "ALREADY_REGISTERED";
export const NO_ACCOUNT = "NO_ACCOUNT";

/** On-device record that this device is signed in to an account.
 *  While set, register UI is hidden and only login is offered, so nobody
 *  registers again and again from the same device. Signing out clears it
 *  (clearAccountFlags), which re-opens login AND new registration. */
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
  const e = new Error(email && email !== "registered" ? t4(getLang() || "en", "auth_alreadyAs", { email }) : at("auth_already"));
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
export async function requestMagicLink({ email, mode = "register" }) {
  const clean = normEmail(email);
  if (mode === "register") {
    // One account per device + per email: block duplicate signups clearly.
    const known = getKnownRegisteredEmail();
    if (known) throw alreadyError(known);
    if (await checkEmailRegistered(clean)) throw alreadyError(clean);
  }
  // Client-side rate limit on top of Supabase's own: one link per minute.
  // (Storage errors are ignored, but the cooldown itself must throw in
  // every language — never match on translated message text.)
  let lastOtp = 0;
  try { lastOtp = Number(window.localStorage.getItem("imp10_otp_last") || 0); } catch { /* ignore */ }
  if (Number.isFinite(lastOtp) && Date.now() - lastOtp < 60000) throw new Error(at("auth_waitMinute"));
  try { window.localStorage.setItem("imp10_otp_last", String(Date.now())); } catch { /* ignore */ }
  const { error } = await supabase.auth.signInWithOtp({
    email: clean,
    options: { shouldCreateUser: mode !== "login", emailRedirectTo: IS_PORTAL ? undefined : "https://skillbox-games.github.io/trap-town-10/" },
  });
  if (error) {
    const msg = (error.message || "").toLowerCase();
    if (mode === "login" && (msg.includes("signups not allowed") || msg.includes("user not found") || msg.includes("not found"))) {
      const e = new Error(at("auth_noAccount"));
      e.code = NO_ACCOUNT; throw e;
    }
    throw new Error(friendlyAuthError(error));
  }
  return true;
}

/** DORMANT — do not wire to any UI yet. The Supabase email currently
 *  contains ONLY a magic link (default template, no custom SMTP), so
 *  players have no code to type and a code field only confuses them.
 *  Re-enable only after custom SMTP is live AND the Magic Link +
 *  Confirm sign-up templates include {{ .Token }} (see
 *  workspace/goals/base44/hidden_files/smtp-alternatives.md).
 *  Verify the 6-digit code; on success a Supabase session exists. */
export async function verifyCode(email, code) {
  const { data, error } = await supabase.auth.verifyOtp({
    email: normEmail(email),
    token: (code || "").trim(),
    type: "email",
  });
  if (error || !data?.user) {
    return { ok: false, error: friendlyAuthError(error) || at("auth_wrongCode") };
  }
  rememberRegisteredEmail(data.user.email || email);
  return { ok: true, user: { id: data.user.id, email: data.user.email || normEmail(email) } };
}

function friendlyAuthError(error) {
  const msg = (error?.message || "").toLowerCase();
  if (msg.includes("rate") || msg.includes("too many") || error?.status === 429)
    return at("auth_rate");
  if (msg.includes("expired")) return at("auth_expired");
  if (msg.includes("invalid") || msg.includes("token")) return at("auth_wrongCode");
  if (msg.includes("email")) return at("auth_badEmail");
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

/** Best-effort removal of the player's social/tournament cloud rows on
 *  account deletion. Some rows may be retained by RLS until
 *  supabase-security-v21.sql is run (e.g. own group messages); the
 *  profile-row deletion in deleteCloudProfile is the hard gate. */
export async function deleteCloudSocialData(userId) {
  if (!userId) return;
  const attempts = [
    supabase.from("group_messages").delete().eq("user_id", userId),
    supabase.from("group_members").delete().eq("user_id", userId),
    supabase.from("tournament_entries").delete().eq("user_id", userId),
    supabase.from("challenges").delete().eq("creator_user_id", userId).in("status", ["open", "queue"]),
  ];
  for (const a of attempts) { try { await a; } catch { /* best effort */ } }
}

/** Clear every on-device trace of the signed-in account: registered-email
 *  flag, pending registration, marketing choice and the stored Supabase
 *  session itself. Anti-farm device keys (device id / nicknames / referral
 *  bonus) and the OTP rate-limit stamp intentionally survive, so switching
 *  accounts cannot farm invite bonuses or spam sign-in links. */
export function clearAccountFlags() {
  try {
    const drop = [];
    for (let i = 0; i < window.localStorage.length; i++) {
      const k = window.localStorage.key(i) || "";
      if (/^sb-.*-auth-token/.test(k)) drop.push(k);
    }
    [KNOWN_EMAIL_KEY, PENDING_KEY, "imp10_account", "imp10_marketing_opt_in", ...drop]
      .forEach((k) => window.localStorage.removeItem(k));
  } catch { /* storage unavailable */ }
}

/** Sign out of Supabase on THIS device only (other devices stay signed
 *  in), then clear the local session/flags even if the network call
 *  fails — a half-logged-out device must never keep offering the old
 *  account or block a new login/registration. Cloud progress is NOT
 *  deleted; logging back in restores it. */
export async function signOutCloud() {
  try { await supabase.auth.signOut({ scope: "local" }); } catch { /* already signed out / offline */ }
  clearAccountFlags();
}

// ---- v16 anti-impersonation / anti-farm helpers (supabase-security-v16.sql) ----

/** True if a REGISTERED player (someone other than me) owns this nickname,
 *  false if it is free / mine, null when the RPC is not installed yet. */
export async function nicknameTaken(nickname) {
  const nick = (nickname || "").trim();
  if (!nick) return false;
  try {
    // Never let a slow network hang the PLAY button: 900ms budget, then
    // proceed (null) — the server unique index still protects registration.
    const rpc = supabase.rpc("nickname_taken", { p_nick: nick });
    const timeout = new Promise((res) => setTimeout(() => res(null), 900));
    const out = await Promise.race([rpc, timeout]);
    if (!out || out.error) return null;
    return Boolean(out.data);
  } catch { return null; }
}

const verifiedCache = new Map(); // lower nick -> {v:boolean, at:number}
/** Which of these nicknames belong to registered accounts? Returns a Set of
 *  lower-cased verified nicknames, or null when the RPC is unavailable.
 *  Used for the ✓ badge so a guest copycat name is visibly unverified. */
export async function verifiedNicknames(nicks) {
  const wanted = [...new Set((nicks || []).map((n) => (n || "").trim()).filter(Boolean))].slice(0, 100);
  if (!wanted.length) return new Set();
  const now = Date.now();
  const out = new Set();
  const missing = [];
  for (const n of wanted) {
    const hit = verifiedCache.get(n.toLowerCase());
    if (hit && now - hit.at < 60000) { if (hit.v) out.add(n.toLowerCase()); }
    else missing.push(n);
  }
  if (!missing.length) return out;
  try {
    const { data, error } = await supabase.rpc("verified_nicknames", { p_nicks: missing });
    if (error || !Array.isArray(data)) return null;
    const found = new Set(data.map((r) => String(typeof r === "string" ? r : r?.verified_nicknames || "").toLowerCase()));
    for (const n of missing) {
      const v = found.has(n.toLowerCase());
      verifiedCache.set(n.toLowerCase(), { v, at: now });
      if (v) out.add(n.toLowerCase());
    }
    return out;
  } catch { return null; }
}

export function isNicknameConflict(error) {
  const msg = `${error?.code || ""} ${error?.message || ""} ${error?.details || ""}`.toLowerCase();
  return msg.includes("23505") && (msg.includes("nickname") || msg.includes("profiles_nickname"));
}

/** Stable per-device id, sent to the server only as a SHA-256 hash.
 *  One referral reward per device, ever — deleting the profile or
 *  registering a new account on the same device does not reset it.
 *  The "trap-town-10:" prefix is the referral domain; the visit
 *  counter hashes the same on-device id under a different prefix
 *  (src/lib/visitor.js) so the two hashes cannot be linked. */
export async function deviceIdHash() {
  const id = readOrCreateDeviceId() || "no-storage-device";
  const hash = await sha256Hex(`trap-town-10:${id}`);
  if (hash) return hash;
  let h = 2166136261;
  for (let i = 0; i < id.length; i++) { h ^= id.charCodeAt(i); h = Math.imul(h, 16777619); }
  return (h >>> 0).toString(16).padStart(8, "0").repeat(4);
}

/** Server-side referral claim (registered invitee only). Returns a status
 *  string: ok | already | capped | daily_cap | self | no_inviter |
 *  auth_required, or null when the RPC is not installed yet. The server
 *  enforces one claim per invitee account AND per device, max 10 credited
 *  invites per inviter, max 3 per day. */
export async function claimReferral(refNickname) {
  try {
    const { data, error } = await supabase.rpc("claim_referral", {
      p_ref_nick: (refNickname || "").trim(),
      p_device_hash: await deviceIdHash(),
    });
    if (error) return null;
    return typeof data === "string" ? data : null;
  } catch { return null; }
}

/** Credited invite count from the server (source of truth), capped at 10. */
export async function myReferralCount() {
  try {
    const { data, error } = await supabase.rpc("my_referral_count");
    if (error || data == null) return null;
    return Math.max(0, Math.min(10, Number(data) || 0));
  } catch { return null; }
}
