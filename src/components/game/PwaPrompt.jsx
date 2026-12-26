import { useEffect, useRef, useState } from "react";
import { t, useLang } from "@/lib/i18n";
import { t2 } from "@/lib/i18n2";

// PWA clarity (v24 extra): install card that explains what installing
// actually does (free, no app store, full-screen, same progress),
// iOS "Add to Home Screen" steps where beforeinstallprompt never
// fires, a 14-day snooze instead of nagging, and a global offline
// banner (also on /play, which has no AppShell) with a back-online
// confirmation. No service worker on purpose: main.jsx unregisters
// stale SWs from older builds, so we never promise offline loading —
// only that on-device progress is kept and sync resumes.
const L = {
  en: {
    benefit: "Free · no app store · opens full-screen from your home screen. Your progress stays exactly the same.",
    ios: "Tap Share ⬆️ below, then “Add to Home Screen”.",
    notNow: "Not now",
    installed: "✅ Installed! Open TRAP TOWN 10 from your home screen.",
    offlineDetail: "Progress on this device is saved. Leaderboards, tournaments & account sync reconnect automatically.",
    backOnline: "✅ Back online — everything is reconnected.",
  },
  he: {
    benefit: "חינם · בלי חנות אפליקציות · נפתח במסך מלא ממסך הבית. ההתקדמות שלך נשארת בדיוק אותו דבר.",
    ios: "לחץ על שיתוף ⬆️ למטה, ואז ״הוסף למסך הבית״.",
    notNow: "לא עכשיו",
    installed: "✅ הותקן! פתח את TRAP TOWN 10 ממסך הבית.",
    offlineDetail: "ההתקדמות במכשיר הזה נשמרת. טבלאות, טורנירים וסנכרון חשבון יתחברו מחדש אוטומטית.",
    backOnline: "✅ חזרת לרשת — הכול מחובר שוב.",
  },
  ar: {
    benefit: "مجاني · بدون متجر تطبيقات · يفتح بملء الشاشة من الشاشة الرئيسية. تقدّمك يبقى كما هو تمامًا.",
    ios: "اضغط مشاركة ⬆️ بالأسفل، ثم «إضافة إلى الشاشة الرئيسية».",
    notNow: "ليس الآن",
    installed: "✅ تم التثبيت! افتح TRAP TOWN 10 من الشاشة الرئيسية.",
    offlineDetail: "تقدّمك على هذا الجهاز محفوظ. لوحات الصدارة والبطولات ومزامنة الحساب ستتصل تلقائيًا.",
    backOnline: "✅ عدت متصلًا — كل شيء متصل من جديد.",
  },
  ru: {
    benefit: "Бесплатно · без магазина приложений · открывается на весь экран с домашнего экрана. Прогресс останется прежним.",
    ios: "Нажми «Поделиться» ⬆️ внизу, затем «На экран „Домой“».",
    notNow: "Не сейчас",
    installed: "✅ Установлено! Открывай TRAP TOWN 10 с домашнего экрана.",
    offlineDetail: "Прогресс на этом устройстве сохранён. Таблицы, турниры и синхронизация аккаунта подключатся автоматически.",
    backOnline: "✅ Снова онлайн — всё переподключено.",
  },
  es: {
    benefit: "Gratis · sin tienda de apps · se abre a pantalla completa desde tu inicio. Tu progreso queda igual.",
    ios: "Toca Compartir ⬆️ abajo y luego «Añadir a pantalla de inicio».",
    notNow: "Ahora no",
    installed: "✅ ¡Instalado! Abre TRAP TOWN 10 desde tu pantalla de inicio.",
    offlineDetail: "Tu progreso en este dispositivo está guardado. Clasificaciones, torneos y sincronización se reconectan solos.",
    backOnline: "✅ Conexión recuperada — todo reconectado.",
  },
  pt: {
    benefit: "Grátis · sem loja de apps · abre em tela cheia da tela inicial. Seu progresso fica igual.",
    ios: "Toque em Compartilhar ⬆️ abaixo e depois «Adicionar à Tela de Início».",
    notNow: "Agora não",
    installed: "✅ Instalado! Abra TRAP TOWN 10 da tela inicial.",
    offlineDetail: "Seu progresso neste aparelho está salvo. Rankings, torneios e sincronização reconectam sozinhos.",
    backOnline: "✅ Online de novo — tudo reconectado.",
  },
  fr: {
    benefit: "Gratuit · sans boutique d'apps · s'ouvre en plein écran depuis l'accueil. Ta progression reste identique.",
    ios: "Touche Partager ⬆️ en bas, puis « Sur l'écran d'accueil ».",
    notNow: "Pas maintenant",
    installed: "✅ Installé ! Ouvre TRAP TOWN 10 depuis ton écran d'accueil.",
    offlineDetail: "Ta progression sur cet appareil est sauvegardée. Classements, tournois et synchro se reconnectent tout seuls.",
    backOnline: "✅ De retour en ligne — tout est reconnecté.",
  },
  de: {
    benefit: "Kostenlos · kein App-Store · startet im Vollbild vom Home-Bildschirm. Dein Fortschritt bleibt gleich.",
    ios: "Tippe unten auf Teilen ⬆️, dann auf „Zum Home-Bildschirm“.",
    notNow: "Nicht jetzt",
    installed: "✅ Installiert! Öffne TRAP TOWN 10 vom Home-Bildschirm.",
    offlineDetail: "Dein Fortschritt auf diesem Gerät ist gespeichert. Ranglisten, Turniere & Konto-Sync verbinden sich automatisch neu.",
    backOnline: "✅ Wieder online — alles neu verbunden.",
  },
  hi: {
    benefit: "मुफ़्त · कोई ऐप स्टोर नहीं · होम स्क्रीन से फुल-स्क्रीन खुलता है। तुम्हारी प्रगति बिल्कुल वैसी ही रहेगी।",
    ios: "नीचे शेयर ⬆️ दबाओ, फिर «होम स्क्रीन पर जोड़ें»।",
    notNow: "अभी नहीं",
    installed: "✅ इंस्टॉल हो गया! होम स्क्रीन से TRAP TOWN 10 खोलो।",
    offlineDetail: "इस डिवाइस पर तुम्हारी प्रगति सेव है। लीडरबोर्ड, टूर्नामेंट और अकाउंट सिंक अपने-आप फिर जुड़ जाएँगे।",
    backOnline: "✅ वापस ऑनलाइन — सब फिर जुड़ गया।",
  },
  tr: {
    benefit: "Ücretsiz · uygulama mağazası yok · ana ekrandan tam ekran açılır. İlerlemen aynen kalır.",
    ios: "Aşağıda Paylaş ⬆️ düğmesine, sonra «Ana Ekrana Ekle»ye dokun.",
    notNow: "Şimdi değil",
    installed: "✅ Kuruldu! TRAP TOWN 10'u ana ekrandan aç.",
    offlineDetail: "Bu cihazdaki ilerlemen kaydedildi. Sıralamalar, turnuvalar ve hesap senkronu otomatik yeniden bağlanır.",
    backOnline: "✅ Tekrar çevrimiçisin — her şey yeniden bağlandı.",
  },
};

const SNOOZE_KEY = "tt10_install_snooze_until";
const SNOOZE_MS = 14 * 24 * 60 * 60 * 1000;

const isStandalone = () =>
  window.matchMedia?.("(display-mode: standalone)").matches ||
  window.navigator.standalone === true;

const isIos = () =>
  /iphone|ipad|ipod/i.test(window.navigator.userAgent) ||
  (window.navigator.platform === "MacIntel" && window.navigator.maxTouchPoints > 1);

const snoozed = () => {
  try { return Number(window.localStorage.getItem(SNOOZE_KEY) || 0) > Date.now(); }
  catch { return false; }
};

export function InstallPrompt({ eligible = false }) {
  const lang = useLang();
  const s = L[lang] || L.en;
  // main.jsx captures beforeinstallprompt early (it can fire before the
  // home route mounts); pick the stashed event up on mount.
  const [evt, setEvt] = useState(() => window.__ttInstallEvt || null);
  const [hidden, setHidden] = useState(() => isStandalone() || snoozed());
  const [ios] = useState(() => isIos());
  const [justInstalled, setJustInstalled] = useState(false);

  useEffect(() => {
    const onPrompt = (e) => { e.preventDefault(); setEvt(e); };
    const onInstalled = () => { setEvt(null); setJustInstalled(true); };
    window.addEventListener("beforeinstallprompt", onPrompt);
    window.addEventListener("appinstalled", onInstalled);
    return () => {
      window.removeEventListener("beforeinstallprompt", onPrompt);
      window.removeEventListener("appinstalled", onInstalled);
    };
  }, []);

  if (justInstalled) {
    return (
      <p role="status" className="panel-cartoon mx-auto mt-4 max-w-md px-4 py-3 text-center text-sm font-extrabold text-indigo-950">
        {s.installed}
      </p>
    );
  }
  // Engagement gate (v40): the card appears only after a first new-best
  // or daily claim (flag set in GameEngine/ProfileContext), or when the
  // home passes eligible for an already-engaged profile — never on a
  // bare first home visit. The 14-day snooze is unchanged.
  let flagged = false;
  try { flagged = window.localStorage.getItem("imp10_pwa_eligible") === "1"; } catch { /* ignore */ }
  if (hidden || (!evt && !ios) || (!eligible && !flagged)) return null;

  const snooze = () => {
    try { window.localStorage.setItem(SNOOZE_KEY, String(Date.now() + SNOOZE_MS)); } catch { /* ignore */ }
    setHidden(true);
  };
  const install = async () => {
    if (!evt) return;
    try {
      await evt.prompt();
      const choice = await evt.userChoice;
      setEvt(null);
      window.__ttInstallEvt = null;
      // Declining the native sheet also snoozes our card — no nagging.
      if (choice?.outcome !== "accepted") snooze();
    } catch { setEvt(null); }
  };

  return (
    <section aria-label={t(lang, "home_install")} className="panel-cartoon mx-auto mt-4 max-w-md px-4 py-3 text-center">
      <p className="text-base font-extrabold text-indigo-950">{t(lang, "home_install")}</p>
      <p className="mt-1 text-sm font-semibold text-indigo-950/80">{s.benefit}</p>
      {evt ? (
        <button onClick={install} className="btn-3d btn-blue mx-auto mt-3 flex px-8 py-3 text-lg">
          {t(lang, "home_install")}
        </button>
      ) : (
        <p className="mt-2 text-sm font-extrabold text-indigo-950">{s.ios}</p>
      )}
      <button onClick={snooze} className="mt-2 min-h-11 px-3 text-sm font-bold text-indigo-900/70 underline">
        {s.notNow}
      </button>
    </section>
  );
}

export function OfflineBanner() {
  const lang = useLang();
  const s = L[lang] || L.en;
  const [online, setOnline] = useState(() => navigator.onLine);
  const [back, setBack] = useState(false);
  const wasOffline = useRef(!navigator.onLine);

  useEffect(() => {
    let timer;
    const update = () => {
      const now = navigator.onLine;
      setOnline(now);
      if (!now) { wasOffline.current = true; setBack(false); }
      else if (wasOffline.current) {
        wasOffline.current = false;
        setBack(true);
        timer = window.setTimeout(() => setBack(false), 3500);
      }
    };
    window.addEventListener("online", update);
    window.addEventListener("offline", update);
    return () => {
      window.removeEventListener("online", update);
      window.removeEventListener("offline", update);
      window.clearTimeout(timer);
    };
  }, []);

  if (online && !back) return null;
  return (
    <div role="status" aria-live="polite"
      className="pointer-events-none fixed inset-x-0 top-0 z-[95] flex justify-center px-3"
      style={{ paddingTop: "max(0.5rem, env(safe-area-inset-top))" }}>
      <div className={`max-w-md rounded-2xl border-[3px] border-white px-4 py-2 text-center shadow-[0_4px_0_rgba(0,0,0,.3)] ${online ? "bg-emerald-700" : "bg-rose-700"}`}>
        <p className="text-sm font-black text-white">{online ? s.backOnline : t2(lang, "offline")}</p>
        {!online && <p className="mt-0.5 text-xs font-bold text-white/90">{s.offlineDetail}</p>}
      </div>
    </div>
  );
}
