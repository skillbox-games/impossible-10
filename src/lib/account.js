
// Email-code accounts. No password is ever asked for or stored.
// NOTE (truthful): until a cloud backend (Supabase) account is connected,
// account snapshots live in this browser's localStorage keyed by email, so
// returning on the SAME device/browser restores exact progress. The OTP code
// itself is only stored as a SHA-256 hash with expiry + attempt limit.
import { readStore, writeStore } from "@/lib/storage";
import { sendCodeEmail } from "@/lib/registrationEmail";

const ACCOUNTS="accounts_v1", OTP="otp_v1";
export const normEmail=e=>(e||"").trim().toLowerCase();
async function sha(s){const b=await crypto.subtle.digest("SHA-256",new TextEncoder().encode(s));return [...new Uint8Array(b)].map(x=>x.toString(16).padStart(2,"0")).join("");}
export function getAccount(email){return readStore(ACCOUNTS,{})[normEmail(email)]||null;}
export function saveAccountSnapshot(email,data){const all=readStore(ACCOUNTS,{});const k=normEmail(email);all[k]={...(all[k]||{}),...data,email:k,updatedAt:new Date().toISOString()};writeStore(ACCOUNTS,all);return all[k];}
export function deleteAccount(email){const all=readStore(ACCOUNTS,{});delete all[normEmail(email)];writeStore(ACCOUNTS,all);}
export async function requestCode({nickname,email,optIn,isNew}){
  const code=String(Math.floor(100000+Math.random()*900000));
  const rec={hash:await sha(normEmail(email)+":"+code),exp:Date.now()+10*60*1000,tries:0};
  const all=readStore(OTP,{});all[normEmail(email)]=rec;writeStore(OTP,all);
  await sendCodeEmail({nickname,email,optIn,code,isNew});
  return true;
}
export async function verifyCode(email,code){
  const all=readStore(OTP,{});const k=normEmail(email);const rec=all[k];
  if(!rec) return {ok:false,error:"No code was sent to this email. Tap resend."};
  if(Date.now()>rec.exp){delete all[k];writeStore(OTP,all);return {ok:false,error:"Code expired. Tap resend for a new one."};}
  if(rec.tries>=5){delete all[k];writeStore(OTP,all);return {ok:false,error:"Too many tries. Tap resend for a new code."};}
  rec.tries+=1;all[k]=rec;writeStore(OTP,all);
  if(await sha(k+":"+(code||"").trim())!==rec.hash) return {ok:false,error:"Wrong code. Check your email and try again."};
  delete all[k];writeStore(OTP,all);return {ok:true};
}
