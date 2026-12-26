// Result sharing: emoji progress grid, share text, native share + clipboard fallback.

import { copyToClipboard } from "@/lib/gameLogic";

export const GAME_URL = "https://skillbox-games.github.io/impossible-10/";
export const GAME_TITLE = "IMPOSSIBLE 10 — Only 1% Beat Level 10";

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
}) {
  const lines = [];
  lines.push(won ? "IMPOSSIBLE 10 — I BEAT IT 👑" : `IMPOSSIBLE 10 — died at Level ${level} 💀`);
  lines.push(emojiGrid(level, won));
  if (won) lines.push("Only 1% beat Level 10. I'm one of them.");
  else if (roast) lines.push(`“${roast}”`);
  lines.push(
    `Score ${Number(score || 0).toLocaleString("en-US")}${streak > 1 ? ` · streak ×${streak}` : ""}${
      dailyStreak > 0 ? ` · 🔥 ${dailyStreak}-day login streak` : ""
    }`,
  );
  if (!won) lines.push("Only 1% beat Level 10. Can you?");
  lines.push(GAME_URL);
  return lines.join("\n");
}

/** Native share sheet when the device has one, clipboard copy otherwise. */
export async function shareResult(text, title = GAME_TITLE) {
  if (typeof navigator !== "undefined" && typeof navigator.share === "function") {
    try {
      await navigator.share({ title, text, url: GAME_URL });
      return { ok: true, method: "native" };
    } catch (err) {
      if (err?.name === "AbortError") return { ok: false, method: "cancelled" };
      // fall through to clipboard
    }
  }
  const copied = await copyToClipboard(text);
  return { ok: copied, method: copied ? "copy" : "failed" };
}