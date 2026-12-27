// v49 Saturday Party event — one crazy hour, original TRAP TOWN 10
// celebration (fireworks, falling gifts, party music). No third-party
// names/assets. All prizes are in-game only, never real money.
//
// When: Saturday 2027-01-02 12:00-13:00 Eastern Time (ET) =
// 17:00-18:00 UTC. Displayed in Eastern Time in every language. Fixed constants, so every player's
// device clock timezone shows the same absolute moment.
import { isAdminUnlocked } from "./admin.js";

export const EVENT_ID = "saturday-2027-01-02";
export const EVENT_START_MS = Date.UTC(2027, 0, 2, 17, 0, 0);
export const EVENT_END_MS = Date.UTC(2027, 0, 2, 18, 0, 0);
// Banner keeps saying "ended" for a day, then disappears for good.
export const EVENT_BANNER_UNTIL_MS = EVENT_END_MS + 24 * 3600 * 1000;

export const EVENT_ENTRY = { coins: 2500, gems: 10 };
// Falling gifts: small coins, rate-limited by spawn interval in the
// overlay and hard-capped per player for the whole event.
export const EVENT_GIFT_COINS = 25;
export const EVENT_GIFT_MAX = 30;
export const EVENT_GIFT_SPAWN_MS = 3500;
// Rare+ battle cards in the win prize (ids from cards.js).
export const EVENT_WIN_CARDS = ["coin2", "heart2", "shield2"];
export const EVENT_SKIN_ID = "party";
export const EVENT_FRAME_ID = "frame_party";

export const EVENT_ENTRY_KEY = `${EVENT_ID}:entry`;
export const EVENT_WIN_KEY = `${EVENT_ID}:win`;

/** "before" | "live" | "ended" for an epoch-ms instant. */
export function eventPhase(nowMs = Date.now()) {
  if (nowMs < EVENT_START_MS) return "before";
  if (nowMs < EVENT_END_MS) return "live";
  return "ended";
}
export const isEventLive = (nowMs = Date.now()) => eventPhase(nowMs) === "live";

/** Whole-unit countdown parts for a positive millisecond span. */
export function countdownParts(spanMs) {
  const s = Math.max(0, Math.floor(spanMs / 1000));
  return {
    days: Math.floor(s / 86400),
    hours: Math.floor((s % 86400) / 3600),
    mins: Math.floor((s % 3600) / 60),
    secs: s % 60,
  };
}

/** Win-Level-10 prize by map: any map counts, higher map pays more.
 *  Map 1 = 50,000 coins + 250 gems … Map 10 = 140,000 + 700. */
export function eventWinPrize(map) {
  const m = Math.min(10, Math.max(1, Math.floor(Number(map) || 1)));
  return {
    map: m,
    coins: 40000 + m * 10000,
    gems: 200 + m * 50,
    cards: [...EVENT_WIN_CARDS],
    skin: EVENT_SKIN_ID,
    frame: EVENT_FRAME_ID,
  };
}

const claimed = (profile, key) => (profile?.event_claimed || []).includes(key);

/** Entry gift: once per profile, only while the real event is live. */
export function canClaimEventEntry(profile, nowMs = Date.now()) {
  return !!profile && isEventLive(nowMs) && !claimed(profile, EVENT_ENTRY_KEY);
}

/** Falling gift: live only, until the per-player cap is reached. */
export function canClaimEventGift(profile, nowMs = Date.now()) {
  return !!profile && isEventLive(nowMs)
    && (profile.event_gift_count || 0) < EVENT_GIFT_MAX;
}

/** Win prize: a real Level-10 win (won, not quit/admin — admin runs
 *  arrive as quit=true in recordRun), once per profile per event. */
export function canClaimEventWin(profile, run, nowMs = Date.now()) {
  return !!profile && !!run?.won && !run?.quit
    && isEventLive(nowMs) && !claimed(profile, EVENT_WIN_KEY);
}

// --- Admin test mode -------------------------------------------------
// Local-only preview for the owner (Codeliad + secret code, same gate
// as the admin panel): turns the celebration layer on immediately on
// THIS device so it can be checked/filmed before Saturday. It never
// affects other players and never pays real prizes — every claim
// function above checks the real clock, not test mode.
const EVENT_TEST_KEY = "imp10_event_test";
export function setEventTestMode(on) {
  try {
    if (on) window.sessionStorage.setItem(EVENT_TEST_KEY, "1");
    else window.sessionStorage.removeItem(EVENT_TEST_KEY);
    window.dispatchEvent(new CustomEvent("imp10-event-test"));
  } catch { /* session storage unavailable */ }
}
export function isEventTestMode(nickname) {
  if (!isAdminUnlocked(nickname)) return false;
  try { return window.sessionStorage.getItem(EVENT_TEST_KEY) === "1"; }
  catch { return false; }
}

// --- Strings (10 languages) ------------------------------------------
const D = {
  en: {
    title: "CRAZY SATURDAY EVENT!", date: "Saturday, Jan 2, 2027 · 12:00–1:00 PM Eastern Time (ET)",
    startsIn: "Starts in", liveNow: "THE EVENT IS LIVE!", endsIn: "Ends in",
    tapPrizes: "Tap to see the prizes 🎁",
    entryTitle: "🎁 Entry gift", entryDesc: "Everyone who enters during the event gets {coins} coins + {gems} gems, once.",
    giftsTitle: "🎆 Falling gifts", giftsDesc: "Tap falling gifts to collect them — {coins} coins each, up to {max} gifts.",
    winTitle: "👑 Beat Level 10 during the event!",
    winDesc: "Any map counts — the higher the map, the bigger the prize. Once per player.",
    winMap: "Map {map}: {coins} coins + {gems} gems",
    winCards: "+ 3 rare cards: Gold Rush, Dragon Heart, Titan Shield",
    exclusive: "+ exclusive Party skin & frame 🎆",
    disclaimer: "All prizes are in-game only — not real money.",
    close: "Close", ended: "The event has ended — thanks for coming! 🎆",
    needProfile: "Pick a nickname and play to get the entry gift.",
    claimedEntry: "🎁 Event gift: +{coins} coins +{gems} gems!",
    giftCollected: "+{coins} coins 🎁", giftTest: "🎁 Test gift — no real prize in test mode",
    winToast: "👑 EVENT PRIZE: +{coins} coins +{gems} gems + rare cards + Party skin & frame!",
    eventOnly: "Saturday event only", skinName: "Saturday Party", frameName: "Party Frame",
    unitD: "d", unitH: "h", unitM: "m", unitS: "s",
  },
  he: {
    title: "איוונט שבת מטורף!", date: "שבת, 2 בינואר 2027 · 12:00–13:00 שעון מזרחי (ET)",
    startsIn: "מתחיל בעוד", liveNow: "האיוונט חי עכשיו!", endsIn: "מסתיים בעוד",
    tapPrizes: "לחצו כדי לראות את הפרסים 🎁",
    entryTitle: "🎁 מתנת כניסה", entryDesc: "כל מי שנכנס במהלך האיוונט מקבל {coins} מטבעות + {gems} יהלומים, פעם אחת.",
    giftsTitle: "🎆 מתנות נופלות", giftsDesc: "לחצו על מתנות נופלות כדי לאסוף אותן — {coins} מטבעות למתנה, עד {max} מתנות.",
    winTitle: "👑 נצחו את שלב 10 במהלך האיוונט!",
    winDesc: "כל מפה נחשבת — ככל שהמפה גבוהה יותר, הפרס גדול יותר. פעם אחת לכל שחקן.",
    winMap: "מפה {map}: {coins} מטבעות + {gems} יהלומים",
    winCards: "+ 3 קלפים נדירים: Gold Rush, Dragon Heart, Titan Shield",
    exclusive: "+ סקין ומסגרת מסיבה בלעדיים 🎆",
    disclaimer: "כל הפרסים הם בתוך המשחק בלבד — לא כסף אמיתי.",
    close: "סגירה", ended: "האיוונט הסתיים — תודה שבאתם! 🎆",
    needProfile: "בחרו כינוי ושחקו כדי לקבל את מתנת הכניסה.",
    claimedEntry: "🎁 מתנת האיוונט: +{coins} מטבעות +{gems} יהלומים!",
    giftCollected: "+{coins} מטבעות 🎁", giftTest: "🎁 מתנת בדיקה — אין פרס אמיתי במצב בדיקה",
    winToast: "👑 פרס האיוונט: +{coins} מטבעות +{gems} יהלומים + קלפים נדירים + סקין ומסגרת מסיבה!",
    eventOnly: "רק באיוונט שבת", skinName: "מסיבת שבת", frameName: "מסגרת מסיבת שבת",
    unitD: "ימים", unitH: "שע׳", unitM: "דק׳", unitS: "שנ׳",
  },
  ar: {
    title: "حدث السبت المجنون!", date: "السبت، 2 يناير 2027 · 12:00–1:00 ظهرًا بالتوقيت الشرقي (ET)",
    startsIn: "يبدأ بعد", liveNow: "الحدث مباشر الآن!", endsIn: "ينتهي بعد",
    tapPrizes: "اضغط لرؤية الجوائز 🎁",
    entryTitle: "🎁 هدية الدخول", entryDesc: "كل من يدخل أثناء الحدث يحصل على {coins} عملة + {gems} جوهرة، مرة واحدة.",
    giftsTitle: "🎆 هدايا متساقطة", giftsDesc: "اضغط الهدايا المتساقطة لجمعها — {coins} عملة لكل هدية، حتى {max} هدية.",
    winTitle: "👑 اهزم المستوى 10 أثناء الحدث!",
    winDesc: "أي خريطة تُحتسب — كلما ارتفعت الخريطة كبرت الجائزة. مرة واحدة لكل لاعب.",
    winMap: "خريطة {map}: {coins} عملة + {gems} جوهرة",
    winCards: "+ 3 بطاقات نادرة: Gold Rush, Dragon Heart, Titan Shield",
    exclusive: "+ مظهر وإطار حفلة حصريان 🎆",
    disclaimer: "كل الجوائز داخل اللعبة فقط — ليست مالًا حقيقيًا.",
    close: "إغلاق", ended: "انتهى الحدث — شكرًا لحضوركم! 🎆",
    needProfile: "اختر اسمًا والعب لتحصل على هدية الدخول.",
    claimedEntry: "🎁 هدية الحدث: +{coins} عملة +{gems} جوهرة!",
    giftCollected: "+{coins} عملة 🎁", giftTest: "🎁 هدية اختبار — لا جائزة حقيقية في وضع الاختبار",
    winToast: "👑 جائزة الحدث: +{coins} عملة +{gems} جوهرة + بطاقات نادرة + مظهر وإطار الحفلة!",
    eventOnly: "حدث السبت فقط", skinName: "حفلة السبت", frameName: "إطار الحفلة",
    unitD: "يوم", unitH: "ساعة", unitM: "دقيقة", unitS: "ثانية",
  },
  ru: {
    title: "БЕЗУМНЫЙ СУББОТНИЙ ИВЕНТ!", date: "Суббота, 2 января 2027 · 12:00–13:00 по восточному времени (ET)",
    startsIn: "Начнётся через", liveNow: "ИВЕНТ УЖЕ ИДЁТ!", endsIn: "Закончится через",
    tapPrizes: "Нажми, чтобы увидеть призы 🎁",
    entryTitle: "🎁 Подарок за вход", entryDesc: "Каждый, кто зайдёт во время ивента, получит {coins} монет + {gems} самоцветов, один раз.",
    giftsTitle: "🎆 Падающие подарки", giftsDesc: "Нажимай падающие подарки, чтобы собрать их — {coins} монет за подарок, до {max} подарков.",
    winTitle: "👑 Пройди уровень 10 во время ивента!",
    winDesc: "Подойдёт любая карта — чем выше карта, тем больше приз. Один раз на игрока.",
    winMap: "Карта {map}: {coins} монет + {gems} самоцветов",
    winCards: "+ 3 редкие карты: Gold Rush, Dragon Heart, Titan Shield",
    exclusive: "+ эксклюзивные скин и рамка вечеринки 🎆",
    disclaimer: "Все призы только внутри игры — не настоящие деньги.",
    close: "Закрыть", ended: "Ивент закончился — спасибо, что пришли! 🎆",
    needProfile: "Выбери ник и играй, чтобы получить подарок за вход.",
    claimedEntry: "🎁 Подарок ивента: +{coins} монет +{gems} самоцветов!",
    giftCollected: "+{coins} монет 🎁", giftTest: "🎁 Тестовый подарок — в тесте нет настоящего приза",
    winToast: "👑 ПРИЗ ИВЕНТА: +{coins} монет +{gems} самоцветов + редкие карты + скин и рамка вечеринки!",
    eventOnly: "Только субботний ивент", skinName: "Субботняя вечеринка", frameName: "Рамка вечеринки",
    unitD: "д", unitH: "ч", unitM: "м", unitS: "с",
  },
  es: {
    title: "¡EVENTO LOCO DEL SÁBADO!", date: "Sábado, 2 de enero de 2027 · 12:00–1:00 PM hora del Este (ET)",
    startsIn: "Empieza en", liveNow: "¡EL EVENTO ESTÁ EN VIVO!", endsIn: "Termina en",
    tapPrizes: "Toca para ver los premios 🎁",
    entryTitle: "🎁 Regalo de entrada", entryDesc: "Quien entre durante el evento recibe {coins} monedas + {gems} gemas, una vez.",
    giftsTitle: "🎆 Regalos que caen", giftsDesc: "Toca los regalos que caen para recogerlos: {coins} monedas cada uno, hasta {max} regalos.",
    winTitle: "👑 ¡Supera el nivel 10 durante el evento!",
    winDesc: "Vale cualquier mapa: cuanto más alto el mapa, mayor el premio. Una vez por jugador.",
    winMap: "Mapa {map}: {coins} monedas + {gems} gemas",
    winCards: "+ 3 cartas raras: Gold Rush, Dragon Heart, Titan Shield",
    exclusive: "+ skin y marco de fiesta exclusivos 🎆",
    disclaimer: "Todos los premios son solo dentro del juego, no dinero real.",
    close: "Cerrar", ended: "El evento terminó. ¡Gracias por venir! 🎆",
    needProfile: "Elige un apodo y juega para recibir el regalo de entrada.",
    claimedEntry: "🎁 Regalo del evento: +{coins} monedas +{gems} gemas!",
    giftCollected: "+{coins} monedas 🎁", giftTest: "🎁 Regalo de prueba: sin premio real en modo prueba",
    winToast: "👑 PREMIO DEL EVENTO: +{coins} monedas +{gems} gemas + cartas raras + skin y marco de fiesta!",
    eventOnly: "Solo evento del sábado", skinName: "Fiesta del sábado", frameName: "Marco de fiesta",
    unitD: "d", unitH: "h", unitM: "m", unitS: "s",
  },
  pt: {
    title: "EVENTO MALUCO DE SÁBADO!", date: "Sábado, 2 de janeiro de 2027 · 12:00–1:00 PM horário do leste (ET)",
    startsIn: "Começa em", liveNow: "O EVENTO ESTÁ AO VIVO!", endsIn: "Termina em",
    tapPrizes: "Toque para ver os prêmios 🎁",
    entryTitle: "🎁 Presente de entrada", entryDesc: "Quem entrar durante o evento ganha {coins} moedas + {gems} gemas, uma vez.",
    giftsTitle: "🎆 Presentes caindo", giftsDesc: "Toque nos presentes que caem para coletar: {coins} moedas cada, até {max} presentes.",
    winTitle: "👑 Vença o nível 10 durante o evento!",
    winDesc: "Vale qualquer mapa — quanto maior o mapa, maior o prêmio. Uma vez por jogador.",
    winMap: "Mapa {map}: {coins} moedas + {gems} gemas",
    winCards: "+ 3 cartas raras: Gold Rush, Dragon Heart, Titan Shield",
    exclusive: "+ skin e moldura de festa exclusivas 🎆",
    disclaimer: "Todos os prêmios são só dentro do jogo — não é dinheiro de verdade.",
    close: "Fechar", ended: "O evento acabou — obrigado por vir! 🎆",
    needProfile: "Escolha um apelido e jogue para ganhar o presente de entrada.",
    claimedEntry: "🎁 Presente do evento: +{coins} moedas +{gems} gemas!",
    giftCollected: "+{coins} moedas 🎁", giftTest: "🎁 Presente de teste — sem prêmio real no modo teste",
    winToast: "👑 PRÊMIO DO EVENTO: +{coins} moedas +{gems} gemas + cartas raras + skin e moldura de festa!",
    eventOnly: "Só no evento de sábado", skinName: "Festa de sábado", frameName: "Moldura de festa",
    unitD: "d", unitH: "h", unitM: "m", unitS: "s",
  },
  fr: {
    title: "ÉVÉNEMENT FOU DU SAMEDI !", date: "Samedi 2 janvier 2027 · 12:00–13:00 heure de l'Est (ET)",
    startsIn: "Commence dans", liveNow: "L'ÉVÉNEMENT EST EN DIRECT !", endsIn: "Se termine dans",
    tapPrizes: "Touche pour voir les prix 🎁",
    entryTitle: "🎁 Cadeau d'entrée", entryDesc: "Qui entre pendant l'événement reçoit {coins} pièces + {gems} gemmes, une fois.",
    giftsTitle: "🎆 Cadeaux qui tombent", giftsDesc: "Touche les cadeaux qui tombent pour les ramasser : {coins} pièces chacun, jusqu'à {max} cadeaux.",
    winTitle: "👑 Bats le niveau 10 pendant l'événement !",
    winDesc: "N'importe quelle carte compte — plus la carte est haute, plus le prix est grand. Une fois par joueur.",
    winMap: "Carte {map} : {coins} pièces + {gems} gemmes",
    winCards: "+ 3 cartes rares : Gold Rush, Dragon Heart, Titan Shield",
    exclusive: "+ skin et cadre de fête exclusifs 🎆",
    disclaimer: "Tous les prix sont uniquement dans le jeu — pas d'argent réel.",
    close: "Fermer", ended: "L'événement est terminé — merci d'être venu ! 🎆",
    needProfile: "Choisis un pseudo et joue pour recevoir le cadeau d'entrée.",
    claimedEntry: "🎁 Cadeau de l'événement : +{coins} pièces +{gems} gemmes !",
    giftCollected: "+{coins} pièces 🎁", giftTest: "🎁 Cadeau de test — aucun prix réel en mode test",
    winToast: "👑 PRIX DE L'ÉVÉNEMENT : +{coins} pièces +{gems} gemmes + cartes rares + skin et cadre de fête !",
    eventOnly: "Événement du samedi uniquement", skinName: "Fête du samedi", frameName: "Cadre de fête",
    unitD: "j", unitH: "h", unitM: "m", unitS: "s",
  },
  de: {
    title: "VERRÜCKTES SAMSTAGS-EVENT!", date: "Samstag, 2. Januar 2027 · 12:00–13:00 Uhr Eastern Time (ET)",
    startsIn: "Startet in", liveNow: "DAS EVENT LÄUFT!", endsIn: "Endet in",
    tapPrizes: "Tippen, um die Preise zu sehen 🎁",
    entryTitle: "🎁 Eintrittsgeschenk", entryDesc: "Wer während des Events reinkommt, bekommt {coins} Münzen + {gems} Edelsteine, einmalig.",
    giftsTitle: "🎆 Fallende Geschenke", giftsDesc: "Tippe fallende Geschenke an, um sie zu sammeln — {coins} Münzen pro Geschenk, bis zu {max} Geschenke.",
    winTitle: "👑 Schlage Level 10 während des Events!",
    winDesc: "Jede Karte zählt — je höher die Karte, desto größer der Preis. Einmal pro Spieler.",
    winMap: "Karte {map}: {coins} Münzen + {gems} Edelsteine",
    winCards: "+ 3 seltene Karten: Gold Rush, Dragon Heart, Titan Shield",
    exclusive: "+ exklusiver Party-Skin & -Rahmen 🎆",
    disclaimer: "Alle Preise sind nur im Spiel — kein echtes Geld.",
    close: "Schließen", ended: "Das Event ist vorbei — danke fürs Kommen! 🎆",
    needProfile: "Wähle einen Nicknamen und spiele, um das Eintrittsgeschenk zu bekommen.",
    claimedEntry: "🎁 Event-Geschenk: +{coins} Münzen +{gems} Edelsteine!",
    giftCollected: "+{coins} Münzen 🎁", giftTest: "🎁 Testgeschenk — kein echter Preis im Testmodus",
    winToast: "👑 EVENT-PREIS: +{coins} Münzen +{gems} Edelsteine + seltene Karten + Party-Skin & -Rahmen!",
    eventOnly: "Nur Samstags-Event", skinName: "Samstagsparty", frameName: "Party-Rahmen",
    unitD: "T", unitH: "Std", unitM: "Min", unitS: "Sek",
  },
  hi: {
    title: "शनिवार का पागल इवेंट!", date: "शनिवार, 2 जनवरी 2027 · 12:00–1:00 PM ईस्टर्न टाइम (ET)",
    startsIn: "शुरू होने में", liveNow: "इवेंट लाइव है!", endsIn: "ख़त्म होने में",
    tapPrizes: "इनाम देखने के लिए दबाओ 🎁",
    entryTitle: "🎁 एंट्री गिफ़्ट", entryDesc: "इवेंट के दौरान आने वाले हर खिलाड़ी को एक बार {coins} सिक्के + {gems} रत्न मिलेंगे।",
    giftsTitle: "🎆 गिरते गिफ़्ट", giftsDesc: "गिरते गिफ़्ट दबाकर इकट्ठा करो — हर गिफ़्ट पर {coins} सिक्के, ज़्यादा से ज़्यादा {max} गिफ़्ट।",
    winTitle: "👑 इवेंट के दौरान लेवल 10 जीतो!",
    winDesc: "कोई भी मैप चलेगा — मैप जितना ऊँचा, इनाम उतना बड़ा। हर खिलाड़ी को एक बार।",
    winMap: "मैप {map}: {coins} सिक्के + {gems} रत्न",
    winCards: "+ 3 दुर्लभ कार्ड: Gold Rush, Dragon Heart, Titan Shield",
    exclusive: "+ ख़ास पार्टी स्किन और फ़्रेम 🎆",
    disclaimer: "सारे इनाम सिर्फ़ गेम के अंदर हैं — असली पैसे नहीं।",
    close: "बंद करो", ended: "इवेंट ख़त्म हो गया — आने के लिए शुक्रिया! 🎆",
    needProfile: "एंट्री गिफ़्ट पाने के लिए निकनेम चुनो और खेलो।",
    claimedEntry: "🎁 इवेंट गिफ़्ट: +{coins} सिक्के +{gems} रत्न!",
    giftCollected: "+{coins} सिक्के 🎁", giftTest: "🎁 टेस्ट गिफ़्ट — टेस्ट मोड में असली इनाम नहीं",
    winToast: "👑 इवेंट इनाम: +{coins} सिक्के +{gems} रत्न + दुर्लभ कार्ड + पार्टी स्किन और फ़्रेम!",
    eventOnly: "सिर्फ़ शनिवार इवेंट", skinName: "शनिवार पार्टी", frameName: "पार्टी फ़्रेम",
    unitD: "दिन", unitH: "घंटे", unitM: "मिनट", unitS: "सेकंड",
  },
  tr: {
    title: "ÇILGIN CUMARTESİ ETKİNLİĞİ!", date: "Cumartesi, 2 Ocak 2027 · 12:00–13:00 Doğu Saati (ET)",
    startsIn: "Başlamasına", liveNow: "ETKİNLİK CANLI!", endsIn: "Bitmesine",
    tapPrizes: "Ödülleri görmek için dokun 🎁",
    entryTitle: "🎁 Giriş hediyesi", entryDesc: "Etkinlik sırasında giren herkes bir kez {coins} altın + {gems} elmas alır.",
    giftsTitle: "🎆 Düşen hediyeler", giftsDesc: "Düşen hediyelere dokunarak topla — hediye başına {coins} altın, en fazla {max} hediye.",
    winTitle: "👑 Etkinlik sırasında 10. seviyeyi yen!",
    winDesc: "Her harita sayılır — harita ne kadar yüksekse ödül o kadar büyük. Oyuncu başına bir kez.",
    winMap: "Harita {map}: {coins} altın + {gems} elmas",
    winCards: "+ 3 nadir kart: Gold Rush, Dragon Heart, Titan Shield",
    exclusive: "+ özel Parti görünümü ve çerçevesi 🎆",
    disclaimer: "Tüm ödüller sadece oyun içindedir — gerçek para değildir.",
    close: "Kapat", ended: "Etkinlik bitti — geldiğiniz için teşekkürler! 🎆",
    needProfile: "Giriş hediyesini almak için bir takma ad seç ve oyna.",
    claimedEntry: "🎁 Etkinlik hediyesi: +{coins} altın +{gems} elmas!",
    giftCollected: "+{coins} altın 🎁", giftTest: "🎁 Test hediyesi — test modunda gerçek ödül yok",
    winToast: "👑 ETKİNLİK ÖDÜLÜ: +{coins} altın +{gems} elmas + nadir kartlar + Parti görünümü ve çerçevesi!",
    eventOnly: "Sadece Cumartesi etkinliği", skinName: "Cumartesi Partisi", frameName: "Parti Çerçevesi",
    unitD: "g", unitH: "sa", unitM: "dk", unitS: "sn",
  },
};

export function tEvent(lang, key, vars) {
  let s = D[lang]?.[key] || D.en[key] || key;
  if (vars) for (const k of Object.keys(vars)) s = s.replaceAll("{" + k + "}", () => String(vars[k]));
  return s;
}
export const EVENT_I18N_KEYS = Object.keys(D.en);
export const EVENT_I18N_LANGS = D;
