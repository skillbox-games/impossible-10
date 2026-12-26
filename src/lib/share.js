// Result sharing: emoji progress grid, share text, native share + clipboard fallback.

import { copyToClipboard, normalizeNick } from "./gameLogic.js";
import { getLang } from "./i18n.js";
import { t2 } from "./i18n2.js";
import { t4 } from "./i18n4.js";

export const GAME_URL = "https://skillbox-games.github.io/trap-town-10/";
export const GAME_TITLE = "TRAP TOWN 10 — Only 1% Beat Level 10";

/** 10 squares: green = passed, red = died here, black = never reached. */
export function emojiGrid(level = 0, won = false) {
  if (won) return `${"🟩".repeat(10)}👑`;
  const passed = Math.max(0, Math.min(10, (level || 0) - 1));
  const failed = level >= 1 && level <= 10;
  const left = Math.max(0, 10 - passed - (failed ? 1 : 0));
  return `${"🟩".repeat(passed)}${failed ? "🟥" : ""}${"⬛".repeat(left)}`;
}

export function formatDuration(ms) {
  const total = Math.max(0, Math.round((ms || 0) / 1000));
  const m = Math.floor(total / 60);
  const s = total % 60;
  return `${m}:${String(s).padStart(2, "0")}`;
}

export function resultShareText({
  level = 0,
  score = 0,
  streak = 0,
  dailyStreak = 0,
  won = false,
  roast = "",
  nickname = "",
  daily = "",
  lang = getLang() || "en",
}) {
  const lines = [];
  lines.push(won ? t2(lang, "shareBeatTitle") : t2(lang, "shareDiedTitle", { n: level }));
  lines.push(emojiGrid(level, won));
  if (won) lines.push(t2(lang, "shareOneOfThem"));
  else if (roast) lines.push(`“${roast}”`);
  lines.push(
    t2(lang, "shareScore", { score: Number(score || 0).toLocaleString("en-US") }) +
    (streak > 1 ? ` · ${t2(lang, "shareStreak", { n: streak })}` : "") +
    (dailyStreak > 0 ? ` · ${t2(lang, "shareLoginStreak", { n: dailyStreak })}` : ""),
  );
  // Beat-me challenge + the real 250-coin invite gift (ProfileContext
  // pays it to a new player arriving via ?ref=) — a concrete reason for
  // the friend to tap, not just "can you?". No nick = no gift promise.
  if (nickname) {
    lines.push(won
      ? t4(lang, "share_challengeWon")
      : t4(lang, "share_challenge", { n: level, score: Number(score || 0).toLocaleString("en-US") }));
  } else if (!won) lines.push(t2(lang, "shareCanYou"));
  // Beat-me deep link: the target travels with the link so the friend
  // lands on a named duel, not the generic home. Display-only — the
  // beat/lvl values are never trusted for any payout (the 250🪙 is the
  // separate ?ref= invite gift, gated in ProfileContext).
  lines.push(inviteUrl(nickname, { score, level, daily }));
  return lines.join("\n");
}

// The invite link inside share text carries ?ref=<nick>. Stripping only
// GAME_URL would leave a dangling "?ref=..." line and lose the referral,
// so match the whole link and hand it to the share sheet as the URL.
const GAME_LINK_RE = /https:\/\/skillbox-games\.github\.io\/trap-town-10\/(\?[^\s]+)?/g;
export function splitShareLink(text) {
  const match = String(text || "").match(GAME_LINK_RE);
  return {
    url: match?.[0] || GAME_URL,
    text: String(text || "").replace(GAME_LINK_RE, "").replace(/\n{3,}/g, "\n\n").trim(),
  };
}

/** Native share sheet when the device has one, clipboard copy otherwise. */
export async function shareResult(text, title = GAME_TITLE) {
  if (typeof navigator !== "undefined" && typeof navigator.share === "function") {
    try {
      const parts = splitShareLink(text);
      await navigator.share({ title, text: parts.text, url: parts.url });
      return { ok: true, method: "native" };
    } catch (err) {
      if (err?.name === "AbortError") return { ok: false, method: "cancelled" };
      // fall through to clipboard
    }
  }
  const copied = await copyToClipboard(text);
  return { ok: copied, method: copied ? "copy" : "failed" };
}
const clampInt = (v, lo, hi) => Math.min(hi, Math.max(lo, Math.floor(Number(v) || 0)));
// Strict calendar date: Date.parse alone rolls 2026-02-31 over to Mar 3,
// which would seed a Daily Challenge that never existed.
export function validDateKey(v) {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(v || "");
  if (!m) return "";
  const [y, mo, d] = [Number(m[1]), Number(m[2]), Number(m[3])];
  if (y < 2020 || y > 2100) return "";
  const dt = new Date(Date.UTC(y, mo - 1, d));
  return dt.getUTCFullYear() === y && dt.getUTCMonth() === mo - 1
    && dt.getUTCDate() === d ? v : "";
}

/** Invite link, optionally carrying a display-only beat-me target:
 *  ?ref=<nick>&beat=<score>&lvl=<level>[&daily=<date>]. */
export function inviteUrl(nickname, target = null) {
  const params = new URLSearchParams();
  const nick = normalizeNick(nickname || "");
  if (nick) params.set("ref", nick);
  if (target && (Number(target.score) > 0 || Number(target.level) > 0)) {
    params.set("beat", String(clampInt(target.score, 0, 20000)));
    params.set("lvl", String(clampInt(target.level, 1, 10)));
    const daily = validDateKey(target.daily);
    if (daily) params.set("daily", daily);
  }
  const qs = params.toString();
  return GAME_URL + (qs ? `?${qs}` : "");
}

/** Parse a beat-me target from URL params (search and/or hash query).
 *  Values are clamped and the nick is sanitized; the result is for
 *  display/chase only — nothing here may ever pay out. Returns null
 *  when no beat target is present. */
export function parseBeatTarget(search = "", hash = "") {
  const fromSearch = new URLSearchParams(String(search || "").replace(/^\?/, ""));
  const fromHash = new URLSearchParams(String(hash || "").split("?")[1] || "");
  const get = (k) => fromSearch.get(k) ?? fromHash.get(k);
  if (get("beat") == null && get("lvl") == null) return null;
  return {
    nick: normalizeNick(get("ref") || ""),
    score: clampInt(get("beat"), 0, 20000),
    level: clampInt(get("lvl") || 1, 1, 10),
    daily: validDateKey(get("daily") || ""),
  };
}

/** The beat-me target in the current page URL, or null. A target naming
 *  the player themselves (own link) is not a duel. */
export function currentBeatTarget(ownNick = "") {
  if (typeof window === "undefined") return null;
  const target = parseBeatTarget(window.location.search, window.location.hash);
  if (!target) return null;
  if (target.nick && ownNick
      && target.nick.toLowerCase() === String(ownNick).toLowerCase()) return null;
  return target;
}
export function inviteText(profile, lang = getLang() || "en") {
  const nick = profile?.nickname || "";
  const best = profile?.best_level || 0;
  return [
    t2(lang, "inviteHeadline"),
    best ? t2(lang, "inviteAtLevel", { n: best, score: Number(profile.best_score || 0).toLocaleString("en-US") }) : t2(lang, "inviteNoBest"),
    nick ? t2(lang, "inviteGiftCode", { nick }) : t2(lang, "inviteGift"),
    inviteUrl(nick),
  ].join("\n");
}
export const shareLinks = (text, url = GAME_URL) => [
  { id: "whatsapp", label: "WhatsApp", emoji: "💬", href: `https://wa.me/?text=${encodeURIComponent(text)}` },
  { id: "telegram", label: "Telegram", emoji: "✈️", href: `https://t.me/share/url?url=${encodeURIComponent(url)}&text=${encodeURIComponent(splitShareLink(text).text)}` },
  { id: "x", label: "X", emoji: "𝕏", href: `https://twitter.com/intent/tweet?text=${encodeURIComponent(text)}` },
  { id: "facebook", label: "Facebook", emoji: "👍", href: `https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(url)}&quote=${encodeURIComponent(text)}` },
  { id: "sms", label: "SMS", emoji: "📱", href: `sms:?&body=${encodeURIComponent(text)}` },
  { id: "email", label: "Email", emoji: "📧", href: `mailto:?subject=${encodeURIComponent(GAME_TITLE)}&body=${encodeURIComponent(text)}` },
];

/** Wordle-style daily result: date, emoji grid, score, referral link. */
export function dailyShareText({ dateKey = "", level = 0, score = 0, won = false, nickname = "", lang = getLang() || "en" }) {
  return [
    t4(lang, "dc_shareTitle", { date: dateKey }),
    emojiGrid(level, won),
    t2(lang, "shareScore", { score: Number(score || 0).toLocaleString("en-US") }),
    nickname
      ? t4(lang, "share_challenge", { n: level, score: Number(score || 0).toLocaleString("en-US") })
      : t2(lang, "shareCanYou"),
    inviteUrl(nickname, { score, level, daily: dateKey }),
  ].join("\n");
}
