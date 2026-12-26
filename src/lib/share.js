// Result sharing: emoji progress grid, share text, native share + clipboard fallback.

import { copyToClipboard } from "@/lib/gameLogic";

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
}) {
  const lines = [];
  lines.push(won ? "TRAP TOWN 10 — I BEAT IT 👑" : `TRAP TOWN 10 — died at Level ${level} 💀`);
  lines.push(emojiGrid(level, won));
  if (won) lines.push("Only 1% beat Level 10. I'm one of them.");
  else if (roast) lines.push(`“${roast}”`);
  lines.push(
    `Score ${Number(score || 0).toLocaleString("en-US")}${streak > 1 ? ` · streak ×${streak}` : ""}${
      dailyStreak > 0 ? ` · 🔥 ${dailyStreak}-day login streak` : ""
    }`,
  );
  if (!won) lines.push("Only 1% beat Level 10. Can you?");
  lines.push(inviteUrl(nickname));
  return lines.join("\n");
}

/** Native share sheet when the device has one, clipboard copy otherwise. */
export async function shareResult(text, title = GAME_TITLE) {
  if (typeof navigator !== "undefined" && typeof navigator.share === "function") {
    try {
      await navigator.share({ title, text: text.replaceAll(GAME_URL,"").trim(), url: GAME_URL });
      return { ok: true, method: "native" };
    } catch (err) {
      if (err?.name === "AbortError") return { ok: false, method: "cancelled" };
      // fall through to clipboard
    }
  }
  const copied = await copyToClipboard(text);
  return { ok: copied, method: copied ? "copy" : "failed" };
}
export const inviteUrl = (nickname) => GAME_URL + (nickname ? `?ref=${encodeURIComponent(nickname)}` : "");
export function inviteText(profile) {
  const nick = profile?.nickname || "";
  const best = profile?.best_level || 0;
  return [
    `🦊 TRAP TOWN 10 — only 1% beat Level 10!`,
    best ? `I'm at Level ${best}${profile?.best_score ? ` · ${Number(profile.best_score).toLocaleString("en-US")} pts` : ""}. Can you beat me?` : "10 maps, 100 traps, battle cards. Can you beat Level 10?",
    `🎁 Join with my link and get 250 free coins${nick ? ` (code: ${nick})` : ""}:`,
    inviteUrl(nick),
  ].join("\n");
}
export const shareLinks = (text, url = GAME_URL) => [
  { id: "whatsapp", label: "WhatsApp", emoji: "💬", href: `https://wa.me/?text=${encodeURIComponent(text)}` },
  { id: "telegram", label: "Telegram", emoji: "✈️", href: `https://t.me/share/url?url=${encodeURIComponent(url)}&text=${encodeURIComponent(text.replaceAll(url,""))}` },
  { id: "x", label: "X", emoji: "𝕏", href: `https://twitter.com/intent/tweet?text=${encodeURIComponent(text)}` },
  { id: "facebook", label: "Facebook", emoji: "👍", href: `https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(url)}&quote=${encodeURIComponent(text)}` },
  { id: "sms", label: "SMS", emoji: "📱", href: `sms:?&body=${encodeURIComponent(text)}` },
  { id: "email", label: "Email", emoji: "📧", href: `mailto:?subject=${encodeURIComponent(GAME_TITLE)}&body=${encodeURIComponent(text)}` },
];
