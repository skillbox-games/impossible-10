
// Welcome/thank-you email via FormSubmit (free form-to-email): delivered as
// an automatic reply to the player, notification to the owner mailbox.
// Sign-in links are sent separately by Supabase Auth.
const FORM_ENDPOINT="https://formsubmit.co/ajax/99c097ed95d817ba557cdc9778ab0aae";
export const GAME_URL="https://skillbox-games.github.io/trap-town-10/";
export const CONTACT_EMAIL="skillbox@muse.ai";

async function post(body){
  const res=await fetch(FORM_ENDPOINT,{method:"POST",headers:{"Content-Type":"application/json",Accept:"application/json"},body:JSON.stringify(body),signal:AbortSignal.timeout(10000)});
  const data=await res.json().catch(()=>({}));
  if(!res.ok||data.success==="false") throw new Error(data.message||"email failed");
  return true;
}

export function longThankYou(nickname){
  return `Dear ${nickname},\n\n`+
  `Thank you — truly thank you — for registering to TRAP TOWN 10. 🎮\n\n`+
  `You have just joined a game built to be beaten by almost nobody: 10 brutal traps, `+
  `split-second timing, fake-outs and a Final Boss that ends almost every run. Only about 1% of players beat Level 10. `+
  `From today, that challenge is yours — and we are honoured to have you in the arena.\n\n`+
  `Play here, free and unlimited: ${GAME_URL}\n\n`+
  `WHAT YOUR FREE ACCOUNT UNLOCKS\n`+
  `🏆 Tournaments — Daily Mini Cup and Weekly Grand Cup vs real players, prizes for the top placements.\n`+
  `🔥 A new Daily Challenge every day (same traps for everyone) and a free 20-tier TRAP PASS.\n`+
  `🏷️ 10% OFF the whole shop for 48 hours, starting now.\n`+
  `💾 Your progress saved to your account — coins, gems, skins, streak and best level, restored when you sign in with this email.\n`+
  `👑 A shot at the crown: beat the Final Boss and wear the champion frame.\n\n`+
  `HOW SIGNING IN WORKS\n`+
  `There is no password to remember. When you return, enter this email and we email you a sign-in link — tap it and you are back in, progress restored. `+
  `Type the code, and you are back exactly where you left off.\n\n`+
  `A FEW PROMISES\n`+
  `• Playing is free forever, with unlimited tries. No card is ever required to play.\n`+
  `• We never sell your data. Your email is used for sign-in links and, only if you opted in, game updates.\n`+
  `• You can delete your account and data at any time in Settings, or by writing to ${CONTACT_EMAIL}.\n`+
  `• Privacy Policy, Terms, Cookie Policy and deletion info are linked at the bottom of the game.\n\n`+
  `Good luck, ${nickname}. The traps are waiting — prove you are the 1%.\n\n`+
  `With appreciation,\nThe TRAP TOWN 10 Team\n${GAME_URL}\n\n`+
  `—\nYou received this email because you registered in TRAP TOWN 10 with this address. `+
  `If this was not you, ignore this message and no account will be used. `+
  `Don't want update emails? Reply STOP and we will remove you. Questions or problems: ${CONTACT_EMAIL}`;
}

export async function sendRegistrationEmail({nickname,email,optIn}){
  nickname=String(nickname||"").replace(/[<>"'`\\]/g,"").trim().slice(0,16)||"Player";
  email=String(email||"").trim().toLowerCase().slice(0,254);
  if(!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return false;
  return post({name:nickname,email,message:`New TRAP TOWN 10 registration: ${nickname} <${email}> · update emails: ${optIn?"YES":"no"}`,
    _subject:"Welcome to TRAP TOWN 10 🎮",_autoresponse:longThankYou(nickname),_template:"table"});
}
