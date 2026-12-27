import { useEffect, useState } from "react";
import { useProfile } from "@/lib/ProfileContext";
import { isAdminNick, isAdminUnlocked, setAdminUnlocked, verifyAdminCode } from "@/lib/admin";
import { useLang } from "@/lib/i18n";

// v45 maintenance mode (owner 27.12 07:35): game is closed for a big
// renovation until 14:30 Israel time today, then it reopens BY ITSELF
// (time-based, so it can never stay stuck). Admin (Codeliad + code)
// can bypass to test.
export const MAINTENANCE_END = Date.parse("2026-12-27T14:30:00+02:00");

const S = {
  en: { title: "We're building the game right now 🔧", sub: "TRAP TOWN 10 is closed for renovation and comes back today at 14:30 with a crazy game and tons of changes!", back: "Back in", admin: "👑 Admin entry", code: "Admin code", enter: "Enter", wrong: "Wrong code" },
  he: { title: "מפתחים את המשחק עכשיו 🔧", sub: "TRAP TOWN 10 סגור לשיפוץ וחוזר היום ב־14:30 עם משחק מטורף והמון שינויים!", back: "חוזרים בעוד", admin: "👑 כניסת אדמין", code: "קוד אדמין", enter: "כניסה", wrong: "קוד שגוי" },
  ar: { title: "نطوّر اللعبة الآن 🔧", sub: "TRAP TOWN 10 مغلقة للتجديد وتعود اليوم في 14:30 بلعبة مجنونة وتغييرات كثيرة!", back: "نعود خلال", admin: "👑 دخول المشرف", code: "رمز المشرف", enter: "دخول", wrong: "رمز خاطئ" },
  ru: { title: "Мы прямо сейчас строим игру 🔧", sub: "TRAP TOWN 10 закрыта на ремонт и вернётся сегодня в 14:30 с безумной игрой и кучей изменений!", back: "Вернёмся через", admin: "👑 Вход админа", code: "Код админа", enter: "Войти", wrong: "Неверный код" },
  es: { title: "Estamos construyendo el juego ahora 🔧", sub: "TRAP TOWN 10 está cerrado por renovación y vuelve hoy a las 14:30 con un juego loco y montones de cambios.", back: "Volvemos en", admin: "👑 Entrada admin", code: "Código admin", enter: "Entrar", wrong: "Código incorrecto" },
  pt: { title: "Estamos construindo o jogo agora 🔧", sub: "TRAP TOWN 10 está fechado para reforma e volta hoje às 14:30 com um jogo insano e muitas mudanças!", back: "Voltamos em", admin: "👑 Entrada admin", code: "Código admin", enter: "Entrar", wrong: "Código errado" },
  fr: { title: "On construit le jeu en ce moment 🔧", sub: "TRAP TOWN 10 est fermé pour rénovation et revient aujourd'hui à 14h30 avec un jeu fou et plein de changements !", back: "Retour dans", admin: "👑 Entrée admin", code: "Code admin", enter: "Entrer", wrong: "Code incorrect" },
  de: { title: "Wir bauen das Spiel gerade 🔧", sub: "TRAP TOWN 10 ist wegen Umbau geschlossen und kommt heute um 14:30 mit einem verrückten Spiel und vielen Änderungen zurück!", back: "Zurück in", admin: "👑 Admin-Zugang", code: "Admin-Code", enter: "Betreten", wrong: "Falscher Code" },
  hi: { title: "हम अभी गेम बना रहे हैं 🔧", sub: "TRAP TOWN 10 नवीनीकरण के लिए बंद है और आज 14:30 पर पागल गेम और ढेर बदलावों के साथ लौटेगा!", back: "वापसी में", admin: "👑 एडमिन प्रवेश", code: "एडमिन कोड", enter: "प्रवेश", wrong: "ग़लत कोड" },
  tr: { title: "Şu anda oyunu inşa ediyoruz 🔧", sub: "TRAP TOWN 10 yenileme için kapalı ve bugün 14:30'da çılgın bir oyun ve bir sürü değişiklikle dönüyor!", back: "Dönüşe kalan", admin: "👑 Admin girişi", code: "Admin kodu", enter: "Gir", wrong: "Yanlış kod" },
};

export function MaintenanceGate({ children }) {
  const lang = useLang();
  const { profile } = useProfile();
  const [now, setNow] = useState(Date.now());
  const [bypass, setBypass] = useState(() => isAdminUnlocked(profile?.nickname));
  const [showAdmin, setShowAdmin] = useState(false);
  const [code, setCode] = useState("");
  const [wrong, setWrong] = useState(false);
  const active = now < MAINTENANCE_END;
  useEffect(() => {
    if (!active) return undefined;
    const id = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, [active]);
  useEffect(() => {
    if (isAdminUnlocked(profile?.nickname)) setBypass(true);
  }, [profile?.nickname]);
  if (!active || bypass) return children;
  const s = S[lang] || S.en;
  const left = Math.max(0, MAINTENANCE_END - now);
  const h = Math.floor(left / 3600000);
  const m = Math.floor((left % 3600000) / 60000);
  const sec = Math.floor((left % 60000) / 1000);
  const pad = (n) => String(n).padStart(2, "0");
  const tryEnter = async () => {
    // v46: entry button is always shown (on the owner's phone the
    // profile/nickname can load late, which hid the button in v45);
    // the code + Codeliad nickname are still both required.
    if (isAdminNick(profile?.nickname) && (await verifyAdminCode(code))) {
      setAdminUnlocked(true);
      setBypass(true);
    } else setWrong(true);
  };
  return (
    <div className="flex h-[100dvh] flex-col items-center justify-center overflow-y-auto bg-gradient-to-b from-indigo-950 via-purple-900 to-rose-900 px-5 py-4 text-center">
      <div className="animate-bounce-soft text-[clamp(2.6rem,10dvh,5rem)]" aria-hidden="true">🔧🎮</div>
      <h1 className="font-heading text-outline mt-2 max-w-lg text-[clamp(1.6rem,5.5dvh,2.6rem)] font-extrabold leading-tight text-white">
        {s.title}
      </h1>
      <p className="mt-3 max-w-md text-[clamp(1rem,3.4dvh,1.25rem)] font-bold leading-snug text-white/90">
        {s.sub}
      </p>
      <p className="mt-4 rounded-3xl border-4 border-white bg-black/45 px-6 py-3 font-heading text-[clamp(1.6rem,6dvh,2.6rem)] font-black tabular-nums text-amber-300" dir="ltr" aria-live="polite">
        {s.back} {pad(h)}:{pad(m)}:{pad(sec)}
      </p>
      <p className="mt-3 text-3xl" aria-hidden="true">🌆 ☣️ 🏔️ 🌵 🛰️ 🌋 👾 🦑 👑 💀</p>
      {(
        <div className="mt-4">
          {!showAdmin ? (
            <button onClick={() => setShowAdmin(true)}
              className="rounded-full border border-white/40 bg-black/35 px-4 py-2 text-sm font-bold text-white/85 active:scale-95">
              {s.admin}
            </button>
          ) : (
            <div className="flex items-center gap-2" dir="ltr">
              <input value={code} onChange={(e) => { setCode(e.target.value); setWrong(false); }}
                inputMode="numeric" autoComplete="off" placeholder={s.code} aria-label={s.code}
                className="w-36 rounded-xl border-2 border-white/60 bg-black/50 px-3 py-2 text-center font-black text-white" />
              <button onClick={tryEnter}
                className="rounded-xl border-2 border-white bg-emerald-600 px-4 py-2 font-black text-white active:scale-95">
                {s.enter}
              </button>
            </div>
          )}
          {wrong && <p className="mt-2 font-bold text-rose-300">{s.wrong}</p>}
        </div>
      )}
    </div>
  );
}
