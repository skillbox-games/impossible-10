
// Free form-to-email service (FormSubmit): registration/code emails are
// delivered as an automatic reply to the player's email, and a notification
// goes to the owner's mailbox. No server of our own, no card, no password.
const FORM_ENDPOINT="https://formsubmit.co/ajax/99c097ed95d817ba557cdc9778ab0aae";
export const GAME_URL="https://skillbox-games.github.io/impossible-10/";
export const CONTACT_EMAIL="skillbox@muse.ai";

async function post(body){
  const res=await fetch(FORM_ENDPOINT,{method:"POST",headers:{"Content-Type":"application/json",Accept:"application/json"},body:JSON.stringify(body)});
  const data=await res.json().catch(()=>({}));
  if(!res.ok||data.success==="false") throw new Error(data.message||"email failed");
  return true;
}

export function longThankYou(nickname){
  return `Dear ${nickname},\n\n`+
  `Thank you — truly thank you — for registering to IMPOSSIBLE 10. 🎮\n\n`+
  `You have just joined a game built to be beaten by almost nobody: 10 brutal traps, `+
  `split-second timing, fake-outs and a Final Boss that ends almost every run. Only about 1% of players beat Level 10. `+
  `From today, that challenge is yours — and we are honoured to have you in the arena.\n\n`+
  `Play here, free and unlimited: ${GAME_URL}\n\n`+
  `WHAT YOUR FREE ACCOUNT UNLOCKS\n`+
  `🏆 The Weekly Tournament — registered players only, top 3 win in-game prizes every week.\n`+
  `🏷️ 10% OFF the whole shop for 48 hours, starting now.\n`+
  `💾 Your progress saved to your account — coins, gems, skins, streak and best level, restored when you sign in with this email.\n`+
  `👑 A shot at the crown: beat the Final Boss and wear the champion frame.\n\n`+
  `HOW SIGNING IN WORKS\n`+
  `There is no password to remember. When you return, enter this email and we send you a 6-digit verification code. `+
  `Type the code, and you are back exactly where you left off.\n\n`+
  `A FEW PROMISES\n`+
  `• Playing is free forever, with unlimited tries. No card is ever required to play.\n`+
  `• We never sell your data. Your email is used for sign-in codes and, only if you opted in, game updates.\n`+
  `• You can delete your account and data at any time in Settings, or by writing to ${CONTACT_EMAIL}.\n`+
  `• Privacy Policy, Terms, Cookie Policy and deletion info are linked at the bottom of the game.\n\n`+
  `Good luck, ${nickname}. The traps are waiting — prove you are the 1%.\n\n`+
  `With appreciation,\nThe IMPOSSIBLE 10 Team\n${GAME_URL}\n\n`+
  `—\nYou received this email because you registered in IMPOSSIBLE 10 with this address. `+
  `If this was not you, ignore this message and no account will be used. `+
  `Don't want update emails? Reply STOP and we will remove you. Questions or problems: ${CONTACT_EMAIL}`;
}

export async function sendCodeEmail({nickname,email,optIn,code,isNew}){
  const body=(isNew?longThankYou(nickname)+"\n\n":"")+ 
    `🔐 YOUR VERIFICATION CODE: ${code}\n\n`+
    `Enter this 6-digit code in IMPOSSIBLE 10 to ${isNew?"finish registering":"sign in and restore your progress"}. `+
    `The code expires in 10 minutes. Never share it with anyone — we will never ask for it outside the game.\n\n`+
    `Play: ${GAME_URL} · Help: ${CONTACT_EMAIL}`;
  return post({name:nickname||"Player",email,
    message:`IMPOSSIBLE 10 ${isNew?"registration":"sign-in"}: ${nickname||""} <${email}> · update emails: ${optIn?"YES":"no"}`,
    _subject:isNew?"Welcome to IMPOSSIBLE 10 🎮 your verification code inside":"IMPOSSIBLE 10 — your sign-in code",
    _autoresponse:body,_template:"table"});
}
export async function sendRegistrationEmail({nickname,email,optIn}){
  return post({name:nickname,email,message:`New IMPOSSIBLE 10 registration: ${nickname} <${email}> · update emails: ${optIn?"YES":"no"}`,
    _subject:"Welcome to IMPOSSIBLE 10 🎮",_autoresponse:longThankYou(nickname),_template:"table"});
}
