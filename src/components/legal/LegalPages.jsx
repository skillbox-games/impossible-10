
import { useEffect, useState } from "react";
import { LANGS, useLang } from "@/lib/i18n";
import { LEGAL_TRANSLATIONS, LEGAL_UI } from "./legalTranslations";
const CONTACT="skillbox@muse.ai"; const UPDATED=new Date(Date.UTC(2026,11,26));
// Truthful legal pages based on the actual code/services. English is the full
// version; Hebrew and the other 8 UI languages are labeled summaries.
// Not a claim of legal approval — owner should have them reviewed before ads/payments.
const PAGES={
about:{en:{title:"ABOUT TRAP TOWN 10",sections:[
["What is TRAP TOWN 10?","TRAP TOWN 10 is an original free browser game built around one simple challenge: survive 10 trap levels in a row. It has 10 maps and 100 levels in total. Every map changes the rules, artwork and difficulty, and the final level of each map is a boss trap designed to test memory, reaction speed, focus and nerve."],
["Original content, updated often","The maps, trap rules, names, text, artwork style, events and game systems are created for TRAP TOWN 10 and updated regularly from player feedback. Recent updates added unique tasks for every map, a full new-player guide, tournaments, 1v1 battles, battle cards, groups, daily challenges and a Saturday event with fireworks and in-game prizes."],
["How it works","Your first 3 games are free as a guest, with no download and no payment. After that, free registration by email link saves your progress across devices and unlocks tournaments and prizes. Coins, gems and prizes are virtual in-game items only and have no cash value."],
["Who runs it","TRAP TOWN 10 is operated as an independent game project. We read player reports, fix real bugs and publish updates on this site and on our YouTube, TikTok and Instagram channels. For questions, bug reports, privacy requests or safety concerns, email "+CONTACT+"."],
["Fair play and safety","Cheating, bots, impersonation, harassment and exploiting bugs are not allowed. The game is not directed at children under 13; younger players should ask a parent or guardian before registering. See the Privacy Policy, Terms, Cookie Policy and Accessibility Statement linked at the bottom of every page."]]},
he:{title:"אודות TRAP TOWN 10",sections:[["מה זה המשחק?","TRAP TOWN 10 הוא משחק דפדפן חינמי ומקורי: 10 מפות, 100 שלבים, ובכל מפה מלכודות שונות וקושי עולה. שלושת המשחקים הראשונים כאורח, אחר כך הרשמה חינמית בקישור למייל שומרת התקדמות ופותחת טורנירים ופרסים במשחק בלבד. המשחק מתעדכן לפי דיווחי שחקנים. שאלות ובאגים: "+CONTACT+"."]]}},
privacy:{en:{title:"PRIVACY POLICY",sections:[
["The short version","TRAP TOWN 10 is a free game. You can play your first 3 games as a guest; after that, free registration is required to keep playing. If you register, we use your email to send a sign-in link and a thank-you email, unlock the tournament and a 10% shop discount, and save your progress. We never sell your data."],
["What we collect","• Registration: nickname and email address. No password is asked for or stored — sign-in uses a magic link emailed by our authentication provider, Supabase (links expire; we never see or store them).\n• Game progress: best level/score, coins, gems, skins/frames/effects, streak, achievements, missions, tournament entries, round scores, 1v1 challenge/queue records, group membership and group chat messages you send (nickname, score and message text, visible to other group members).\n• Preferences: marketing opt-in (only if you tick it), cookie-consent choice, sound/animation settings.\n• Technical: our host (GitHub Pages), cloud backend (Supabase) and email form provider (FormSubmit) may process IP address, browser/device data and timestamps in their server logs to deliver the site/email and prevent abuse. We also keep a private visit counter: once per browser session your browser asks ipwho.is which country the visit comes from — that request necessarily reveals your IP address to ipwho.is, which processes it under its own policy — and we store only the two-letter country code, a timestamp and a SHA-256 hash of a random device id kept in your browser's local storage (the raw id never leaves your browser; never your IP address, nickname or email, and no tracking cookie), so the owner can see aggregate total and unique visitors by country; clearing browser data creates a new id and counts as a new unique visitor; these stats are never shown in the game. If that lookup fails, the country may instead be guessed on your device from your timezone or language settings, or left unknown. A differently-hashed version of that same on-device id is used only to stop invite-bonus farming, so the visitor hash and the anti-farming hash cannot be linked to each other. We do not run advertising analytics or tracking pixels."],
["Where data is stored","For registered players, your email, nickname, marketing opt-in and game progress are stored in our cloud database (Supabase, EU region: Ireland), protected by row-level security so only your signed-in account can read or change your row. Signing in with the same email on any device restores your progress. A cache is also kept in your browser's local storage for speed and guest play. Sign-in link emails are sent by Supabase; the welcome/thank-you email is processed by FormSubmit and a registration notification is delivered to the owner's mailbox (skillbox@muse.ai)."],
["Third parties","GitHub (GitHub Pages hosting), Supabase (authentication sign-in link emails + cloud progress database, EU: Ireland), FormSubmit (welcome email delivery + owner notification), ipwho.is (one country lookup per browser session; it sees your IP address to answer, we keep only the country code from it). Future: Google AdSense may be added for ads — see Cookies. No ads are active now, and no data is shared with advertisers today. We do not sell or rent personal data."],
["Security","The site is served over HTTPS. No passwords exist to leak. Sign-in links are handled by Supabase Auth and expire quickly; database row-level security prevents players accessing each other's data. We collect only what the game needs. No system is 100% secure; report issues to "+CONTACT+"."],
["Your rights","You may request access, correction or deletion of your data, and withdraw marketing consent, by emailing "+CONTACT+". You can also delete everything yourself in Settings → Delete my data. Clearing browser data removes local storage."],
["Children","The game is not directed at children under 13. If you are under your country's age of digital consent, ask a parent/guardian before registering."],
["Future advertising","If Google AdSense is enabled later, Google and partners may use advertising cookies/identifiers to serve and measure ads, subject to your cookie consent where required. This page and the Cookie Policy will describe it before ads go live."],
["Changes & contact","Changes are posted here with a new date. Questions: "+CONTACT+"."]]},
he:{title:"מדיניות פרטיות (תקציר)",sections:[["בקצרה","המשחק חינמי. בהרשמה נשמרים כינוי ואימייל, בלי סיסמה — כניסה בקישור למייל. ההתקדמות נשמרת בענן (Supabase, אירלנד) ומשוחזרת בכל מכשיר. האתר מאוחסן ב-GitHub Pages, קישורי כניסה נשלחים דרך Supabase ומייל הברכה דרך FormSubmit. לא מוכרים מידע. למחיקה: הגדרות ← מחק את הנתונים שלי, או "+CONTACT+". מונה ביקורים פרטי: פעם אחת לכל הפעלת דפדפן הדפדפן שואל את ipwho.is מאיזו מדינה הביקור (הבקשה חושפת בפניו את כתובת ה־IP שלך, לפי המדיניות שלו), ואצלנו נשמרים רק קוד מדינה בן שתי אותיות, חותמת זמן וגיבוב SHA-256 של מזהה מכשיר אקראי שנשמר בדפדפן שלך (המזהה עצמו לא יוצא מהדפדפן; בלי IP, כינוי או אימייל ובלי עוגיית מעקב) — כדי לראות סך ביקורים ומבקרים ייחודיים לפי מדינה; מחיקת נתוני דפדפן יוצרת מזהה חדש ונספרת כמבקר ייחודי חדש, והנתונים לא מוצגים במשחק; אם הבדיקה נכשלת, המדינה עשויה להיות מנוחשת במכשיר מאזור הזמן או השפה, או להישאר לא ידועה. פרסומות עתידיות (AdSense) יופעלו רק אחרי עדכון מדיניות והסכמת עוגיות."]]}},
terms:{en:{title:"TERMS OF SERVICE",sections:[
["The game","TRAP TOWN 10 is a free skill game: 10 trap levels, unlimited tries, virtual coins/gems/items with no cash value. Guests may play their first 3 games, then free registration is required; registered players may enter knockout tournaments and 1v1 coin battles against other players (empty tournament slots may be filled by clearly labeled computer opponents (bots)). Entry fees and prizes are virtual coins/gems/trophies only — never real money, and virtual items cannot be cashed out. Scores have reasonable sanity limits and the first submitted score per tournament round counts; exploiting bugs or forged links to gain currency may void prizes and suspend the account."],
["Accounts","Register with a valid email and nickname. Sign-in is by emailed magic link — keep your email secure and never share sign-in links. You are responsible for activity under your account. One person, one tournament identity."],
["Fair play","No cheating, bots, scripts, exploiting bugs, manipulating scores/storage, impersonation, harassment, hate speech, spam or illegal content. We may remove scores, prizes or accounts that break these rules."],
["Virtual items & prizes","Coins, gems, skins and prizes are in-game only, have no monetary value, cannot be exchanged for cash, and may be adjusted for balance/fairness. Tournament prizes are as described in-game."],
["Intellectual property","The game, name, art, text and code are owned by the operator or licensors. You may play and share links/screenshots; you may not copy, resell or rebrand the game."],
["Suspension","We may suspend or delete accounts that violate these terms, abuse systems, or create legal/security risk."],
["Liability","The game is provided 'as is' without warranties, to the extent permitted by law. We are not liable for indirect losses, lost progress due to device/browser clearing, or third-party service outages. Nothing limits liability that cannot be limited by law."],
["Changes & contact","Terms may change; the current version is posted here. Contact: "+CONTACT+"."]]},
he:{title:"תנאי שימוש (תקציר)",sections:[["כללים","משחק חינמי, מטבעות וירטואליים בלי ערך כספי. אסור לרמות, להשתמש בבוטים/באגים, להטריד או להתחזות. חשבון שמפר כללים עלול להיחסם/להימחק. ליצירת קשר: "+CONTACT+"."]]}},
cookies:{en:{title:"COOKIE POLICY",sections:[
["What we use today","No advertising or tracking cookies are active today. The game uses browser local storage (similar technology) for essentials: nickname/profile, progress, account session, discount timer, settings, your cookie-consent choice and a random device id (only a hash of it is ever sent — see Privacy Policy)."],
["Essential storage","Without this storage the game cannot save progress or sign you in. It stays on your device until you delete your data or clear browser data. Registered progress is also stored in the cloud (see Privacy Policy)."],
["Future advertising cookies","If Google AdSense is added later, Google/partners may set advertising cookies and use ad identifiers to serve, personalize (where you have consented) and measure ads. They will only be used after consent where the law requires it, via the consent banner."],
["Your choices","Use the consent banner (Accept / Decline ads) — declining keeps ads off. You can change your choice by clearing site data, and delete game data in Settings. Browser settings can block cookies/storage, but progress/sign-in may stop working."],
["Contact","Questions: "+CONTACT+"."]]},
he:{title:"מדיניות עוגיות (תקציר)",sections:[["היום","אין עוגיות פרסום/מעקב. יש אחסון מקומי הכרחי להתקדמות, כניסה ומזהה מכשיר אקראי (רק גיבוב שלו נשלח). פרסומות עתידיות רק עם הסכמה בבאנר. שאלות: "+CONTACT+"."]]}},
deletion:{en:{title:"DELETE ACCOUNT & DATA",sections:[
["Delete it yourself (fastest)","Open Settings → Delete my data → tap again to confirm. This deletes your cloud profile row (progress, coins/gems/items, registration record) from our Supabase database, removes your group/tournament/challenge records where the database allows it, removes local game data from this device, and signs you out. Small anti-abuse markers stay on the device (a hashed device id, nicknames used on this device, and codes of challenges already played) so deletion cannot be used to farm invite bonuses or replay challenges; your language and cookie-consent choices also stay. Honest note: the underlying sign-in identity (your email in the authentication system) cannot be erased from inside the game — email us and we will erase it from the auth provider too."],
["Request by email","Email "+CONTACT+" from your registered address with subject 'Delete my TRAP TOWN 10 data'. We will confirm and delete owner-held registration records (e.g. notification emails) without undue delay, subject to legal retention duties."],
["What is deleted","Nickname, email registration record, progress/scores, virtual items, streak/achievements, marketing opt-in. The authentication-system email identity is erased on email request (see above)."],
["What may remain briefly","Host/backend/email-provider server logs (e.g. IP/timestamps) are controlled by GitHub/Supabase/FormSubmit under their policies and deleted on their schedules. Backups of code (GitHub) contain no player passwords."],
["After deletion","You may play again as a guest or register again. Deleted progress cannot be restored."]]},
he:{title:"מחיקת חשבון ומידע (תקציר)",sections:[["מחיקה","הגדרות ← מחק את הנתונים שלי ← לחץ שוב לאישור, או מייל ל־"+CONTACT+" מהכתובת הרשומה עם הכותרת 'Delete my TRAP TOWN 10 data'. המחיקה מסירה את פרופיל הענן וההתקדמות ואת הנתונים המקומיים מהמכשיר ומנתקת אותך; זהות הכניסה עצמה (האימייל במערכת האימות) נמחקת רק בבקשה במייל. התקדמות שנמחקה אי אפשר לשחזר."]]}},
contact:{en:{title:"CONTACT & REPORT",sections:[
["Contact","Email: "+CONTACT+" — questions, privacy/data requests, account deletion, bug reports, cheating reports, copyright or safety concerns."],
["Report a problem","Include: your nickname, device/browser, what happened, level/screen, and a screenshot if possible. Never send passwords or sign-in links — we will never ask for them."],
["Response","We read reports and fix real issues. No business postal address is published; email is the contact channel."]]},
he:{title:"יצירת קשר (תקציר)",sections:[["מייל",CONTACT+" — שאלות, מחיקת מידע, באגים ודיווחים. לא לשלוח סיסמאות/קישורי כניסה."]]}},
accessibility:{en:{title:"ACCESSIBILITY STATEMENT",sections:[
["Our aim","TRAP TOWN 10 should be playable by as many people as possible. This statement describes, honestly, what we have built so far and where the game still falls short. It is not a claim of legal compliance, WCAG certification or approval by any authority."],
["What works today","• Keyboard play: Tab/Shift+Tab moves, Enter/Space activates, arrow keys move between choices, number keys 1–9 pick a choice in choice levels, Space taps in the timing/reaction levels, and digits/Backspace work in the memory-code level.\n• Visible focus: a high-contrast double ring shows where keyboard focus is.\n• Screen readers: icon buttons and links have text labels, dialogs are labelled, the timer/progress/lives are announced as values, and pages set language and direction (including RTL).\n• Reduced motion: the game honours your device's prefers-reduced-motion setting and the Animations toggle in Settings — confetti, shaking and decorative animation turn off.\n• Large text: Settings → Large text makes text bigger across the game and is remembered on this device (and in your profile when signed in).\n• Touch targets are at least 44px for main controls, and there is a skip-to-content link.\n• Contrast: main text colours were checked against the game's dark panels (body text at least 4.5:1 on panels; large button text at least 4.5:1 after the v22.4 darkening)."],
["Known limits","Some traps are visual or reflex-based by design: the colour-word levels (2 and 10), the odd-emoji level (7), the star-catch grid (5) and the reaction/timing levels (1 and 6) may be hard or impossible with a screen reader alone or with limited reaction speed, and timers cannot be extended. Emoji and shape choices are labelled, but the label can reveal the answer in the odd-one-out level. We have not done a full screen-reader playthrough of every screen, and the non-English versions of this statement are summaries."],
["Feedback","Found a barrier, or need the game in another format? Email "+CONTACT+" with your device, browser and what happened. We read reports and fix real barriers where we can; we cannot promise a fix date."],
["Review","We revisit accessibility as the game changes and update this page (with its date) when support materially changes."]]},
he:{title:"הצהרת נגישות (תקציר)",sections:[["מה עובד היום","משחק במקלדת (Tab, Enter, רווח, חצים ומקשי 1–9 לבחירה), סימון פוקוס ברור, תוויות לקוראי מסך בכפתורים ובקישורים, הפחתת תנועה מהגדרות המכשיר או מהמשחק, טקסט גדול בהגדרות שנשמר במכשיר, יעדי מגע של 44px לפחות וקישור דילוג לתוכן. ניגודיות הטקסט העיקרי נבדקה על הפאנלים הכהים של המשחק."],["מגבלות ידועות","חלק מהשלבים מבוססים על צבעים, אימוג'י או מהירות תגובה ועשויים להיות קשים או בלתי אפשריים עם קורא מסך בלבד, ואי אפשר להאריך את הטיימרים. ההצהרה מתארת את מה שבנינו ואינה טענת עמידה בחוק או אישור WCAG. מצאת חסם? כתוב ל-"+CONTACT+" וננסה לתקן."]]}},
};

// Merge the 8 summary translations into each page (en/he defined above).
for (const [code, pages] of Object.entries(LEGAL_TRANSLATIONS)) {
  for (const [page, content] of Object.entries(pages)) {
    if (PAGES[page]) PAGES[page][code] = content;
  }
}
const fill = (text) => text.split("{contact}").join(CONTACT);
const uiFor = (lang) => LEGAL_UI[lang] || LEGAL_UI.en;
const dirFor = (lang) => (LANGS.find((l) => l.code === lang)?.rtl ? "rtl" : "ltr");

export function LegalPage({ page }) {
  const appLang = useLang();
  const [lang, setLang] = useState(() => (PAGES[page][appLang] ? appLang : "en"));
  // Follow the app language if it changes while the page is open; the buttons
  // below only switch this page, not the whole app.
  useEffect(() => { if (PAGES[page][appLang]) setLang(appLang); }, [appLang, page]);
  const d = PAGES[page][lang] || PAGES[page].en;
  const ui = uiFor(lang);
  const updated = new Intl.DateTimeFormat(lang, { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" }).format(UPDATED);
  return <article dir={dirFor(lang)} lang={lang} className="panel-dark p-4 pb-6 text-sm leading-relaxed text-white/85 sm:p-5">
    <header className="text-center"><p className="text-xs font-bold uppercase tracking-[0.3em] text-white/70">{ui.legal} · {updated}</p>
    <h1 className="font-heading mt-1 text-2xl text-white">{d.title}</h1>
    <div className="mt-3 flex flex-wrap justify-center gap-1.5">
      {LANGS.filter((l) => PAGES[page][l.code]).map((l) => (
        <button key={l.code} onClick={() => setLang(l.code)} aria-pressed={lang === l.code}
          className={"min-h-11 rounded-full px-3.5 py-2 text-sm font-bold " + (lang === l.code ? "bg-emerald-400 text-black" : "bg-white/10 text-white/70")}>{l.native}</button>
      ))}
    </div></header>
    {d.sections.map(([t, b]) => <section key={t} className="mt-5"><h2 className="font-heading text-sm uppercase tracking-[0.14em] text-white">{t}</h2>
      {fill(b).split("\n").map((line, i) => <p key={i} className="mt-1.5 whitespace-pre-line">{line}</p>)}</section>)}
    <p className="mt-6 rounded-xl border border-white/15 bg-white/[0.05] p-3 text-sm text-white/85">{ui.contact}: <span dir="ltr">{CONTACT}</span></p>
  </article>;
}
export function CookieConsent() {
  const lang = useLang();
  const ui = uiFor(lang);
  const [choice, setChoice] = useState(() => { try { return localStorage.getItem("imp10_cookie_consent"); } catch { return "x"; } });
  if (choice) return null;
  const pick = (v) => { try { localStorage.setItem("imp10_cookie_consent", v); } catch { /* ignore */ } setChoice(v); };
  return <div dir={dirFor(lang)} lang={lang} className="fixed inset-x-3 bottom-24 z-40 mx-auto max-w-md rounded-2xl border border-white/15 bg-[#17102b]/95 p-4 shadow-2xl backdrop-blur">
    <p className="text-sm font-bold text-white">{ui.cookieTitle}</p>
    <p className="mt-1 text-xs leading-relaxed text-white/80">{ui.cookieBody} <a href="#/cookies" className="text-emerald-300 underline">{ui.cookieLink}</a></p>
    <div className="mt-3 flex gap-2">
      <button onClick={() => pick("accepted")} className="h-11 flex-1 rounded-xl bg-emerald-400 text-sm font-bold text-black">{ui.accept}</button>
      <button onClick={() => pick("declined")} className="h-11 flex-1 rounded-xl bg-white/10 text-sm font-bold text-white">{ui.decline}</button>
    </div></div>;
}
