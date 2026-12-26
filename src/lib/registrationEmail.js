// Sends the registration to the owner's mailbox and triggers an automatic
// thank-you email to the player (free form-to-email service, no server).
const FORM_ENDPOINT = "https://formsubmit.co/ajax/99c097ed95d817ba557cdc9778ab0aae";
export const GAME_URL = "https://skillbox-games.github.io/impossible-10/";

export async function sendRegistrationEmail({ nickname, email, optIn }) {
  const thanks =
    `Thanks for registering to IMPOSSIBLE 10, ${nickname}! You are in. 🎮\n\n` +
    `Play here: ${GAME_URL}\n\n` +
    `What you unlocked:\n` +
    `🏆 Weekly tournament — top 3 win in-game prizes\n` +
    `🏷️ 10% OFF the whole shop for 48 hours\n` +
    `💾 Your progress is saved\n\n` +
    `Good luck — only 1% beat Level 10.\n\n` +
    `You got this email because you registered in the game. ` +
    `Don't want update emails? Reply STOP and we will remove you.`;
  const res = await fetch(FORM_ENDPOINT, {
    method: "POST",
    headers: { "Content-Type": "application/json", Accept: "application/json" },
    body: JSON.stringify({
      name: nickname,
      email,
      message: `New IMPOSSIBLE 10 registration: ${nickname} <${email}> · update emails: ${optIn ? "YES" : "no"}`,
      _subject: "IMPOSSIBLE 10 — new player registered",
      _autoresponse: thanks,
      _template: "table",
    }),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok || data.success === "false") throw new Error(data.message || "email failed");
  return true;
}
