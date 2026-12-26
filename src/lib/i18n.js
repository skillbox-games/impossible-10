// UI languages: picker at first start + Settings. RTL for Hebrew/Arabic.
import { useEffect, useState } from "react";

export const LANGS = [
  { code: "en", name: "English", native: "English", flag: "🇬🇧", rtl: false },
  { code: "he", name: "Hebrew", native: "עברית", flag: "🇮🇱", rtl: true },
  { code: "ar", name: "Arabic", native: "العربية", flag: "🇸🇦", rtl: true },
  { code: "ru", name: "Russian", native: "Русский", flag: "🇷🇺", rtl: false },
  { code: "es", name: "Spanish", native: "Español", flag: "🇪🇸", rtl: false },
  { code: "pt", name: "Portuguese", native: "Português", flag: "🇧🇷", rtl: false },
  { code: "fr", name: "French", native: "Français", flag: "🇫🇷", rtl: false },
  { code: "de", name: "German", native: "Deutsch", flag: "🇩🇪", rtl: false },
  { code: "hi", name: "Hindi", native: "हिन्दी", flag: "🇮🇳", rtl: false },
  { code: "tr", name: "Turkish", native: "Türkçe", flag: "🇹🇷", rtl: false },
];
const KEY = "imp10_lang";
export const getLang = () => {
  try { return localStorage.getItem(KEY) || ""; } catch { return ""; }
};
export function setLang(code) {
  try { localStorage.setItem(KEY, code); } catch { /* ignore */ }
  applyDir(code);
  window.dispatchEvent(new CustomEvent("imp10-lang", { detail: code }));
}
export function applyDir(code) {
  const lang = LANGS.find((l) => l.code === code) || LANGS[0];
  document.documentElement.lang = lang.code;
  document.documentElement.dir = lang.rtl ? "rtl" : "ltr";
}
export function useLang() {
  const [lang, setLangState] = useState(() => getLang() || "en");
  useEffect(() => {
    const on = (e) => setLangState(e.detail);
    window.addEventListener("imp10-lang", on);
    return () => window.removeEventListener("imp10-lang", on);
  }, []);
  return lang;
}

const D = {
  en: { play:"PLAY NOW!", daily:"DAILY", map:"MAP", tournament:"TOURNAMENT", live:"1v1 LIVE", cards:"Cards", shop:"Shop", home:"Home", team:"Team", wheel:"WHEEL", ranks:"RANKS", invite:"INVITE", quests:"DAILY QUESTS", bestLevel:"Best level", bestScore:"Best score", runs:"Runs", battleCards:"YOUR BATTLE CARDS", openPacks:"OPEN PACKS", skip:"SKIP ▶", getReady:"GET READY!", level:"LEVEL", boss:"FINAL BOSS", breathe:"Breathe", choose:"Choose your language", guest:"No login needed — play as a guest right now!", nickname:"What's your nickname?", tagline:"10 maps · 100 traps · battle cards · FREE forever 🎮", vsReal:"vs real players", winPrizes:"8 players · win 🪙💎", settings:"SETTINGS", language:"Language" },
  he: { play:"שחק עכשיו!", daily:"יומי", map:"מפה", tournament:"טורניר", live:"1v1 חי", cards:"קלפים", shop:"חנות", home:"בית", team:"קבוצה", wheel:"גלגל", ranks:"דירוג", invite:"הזמן חברים", quests:"משימות יומיות", bestLevel:"שלב שיא", bestScore:"ניקוד שיא", runs:"משחקים", battleCards:"קלפי הקרב שלך", openPacks:"פתח חבילות", skip:"דלג ▶", getReady:"התכונן!", level:"שלב", boss:"בוס סופי", breathe:"נשום", choose:"בחר שפה", guest:"לא צריך להתחבר — שחק כאורח עכשיו!", nickname:"מה הכינוי שלך?", tagline:"10 מפות · 100 מלכודות · קלפי קרב · חינם לתמיד 🎮", vsReal:"נגד שחקנים אמיתיים", winPrizes:"8 שחקנים · זכה 🪙💎", settings:"הגדרות", language:"שפה" },
  ar: { play:"العب الآن!", daily:"يومي", map:"خريطة", tournament:"بطولة", live:"1 ضد 1 مباشر", cards:"بطاقات", shop:"متجر", home:"الرئيسية", team:"فريق", wheel:"عجلة", ranks:"تصنيف", invite:"ادعُ أصدقاء", quests:"مهام يومية", bestLevel:"أفضل مستوى", bestScore:"أفضل نقاط", runs:"محاولات", battleCards:"بطاقات القتال", openPacks:"افتح الحزم", skip:"تخطي ▶", getReady:"استعد!", level:"مستوى", boss:"الزعيم الأخير", breathe:"تنفس", choose:"اختر لغتك", guest:"لا حاجة لتسجيل الدخول — العب كضيف الآن!", nickname:"ما اسمك المستعار؟", tagline:"10 خرائط · 100 فخ · بطاقات قتال · مجاني للأبد 🎮", vsReal:"ضد لاعبين حقيقيين", winPrizes:"8 لاعبين · اربح 🪙💎", settings:"الإعدادات", language:"اللغة" },
  ru: { play:"ИГРАТЬ!", daily:"ЕЖЕДНЕВНО", map:"КАРТА", tournament:"ТУРНИР", live:"1v1 LIVE", cards:"Карты", shop:"Магазин", home:"Главная", team:"Команда", wheel:"КОЛЕСО", ranks:"РЕЙТИНГ", invite:"ПРИГЛАСИТЬ", quests:"ЕЖЕДНЕВНЫЕ ЗАДАНИЯ", bestLevel:"Лучший уровень", bestScore:"Лучший счёт", runs:"Игр", battleCards:"ВАШИ КАРТЫ БОЯ", openPacks:"ОТКРЫТЬ ПАКИ", skip:"ПРОПУСТИТЬ ▶", getReady:"ПРИГОТОВЬСЯ!", level:"УРОВЕНЬ", boss:"ФИНАЛЬНЫЙ БОСС", breathe:"Дыши", choose:"Выбери язык", guest:"Вход не нужен — играй гостем прямо сейчас!", nickname:"Твой ник?", tagline:"10 карт · 100 ловушек · карты боя · БЕСПЛАТНО навсегда 🎮", vsReal:"против реальных игроков", winPrizes:"8 игроков · выигрывай 🪙💎", settings:"НАСТРОЙКИ", language:"Язык" },
  es: { play:"¡JUGAR!", daily:"DIARIO", map:"MAPA", tournament:"TORNEO", live:"1v1 EN VIVO", cards:"Cartas", shop:"Tienda", home:"Inicio", team:"Equipo", wheel:"RULETA", ranks:"RANKING", invite:"INVITAR", quests:"MISIONES DIARIAS", bestLevel:"Mejor nivel", bestScore:"Mejor puntaje", runs:"Partidas", battleCards:"TUS CARTAS DE BATALLA", openPacks:"ABRIR SOBRES", skip:"SALTAR ▶", getReady:"¡PREPÁRATE!", level:"NIVEL", boss:"JEFE FINAL", breathe:"Respira", choose:"Elige tu idioma", guest:"Sin registro: ¡juega como invitado ahora!", nickname:"¿Tu apodo?", tagline:"10 mapas · 100 trampas · cartas · GRATIS para siempre 🎮", vsReal:"contra jugadores reales", winPrizes:"8 jugadores · gana 🪙💎", settings:"AJUSTES", language:"Idioma" },
  pt: { play:"JOGAR!", daily:"DIÁRIO", map:"MAPA", tournament:"TORNEIO", live:"1v1 AO VIVO", cards:"Cartas", shop:"Loja", home:"Início", team:"Equipe", wheel:"ROLETA", ranks:"RANKING", invite:"CONVIDAR", quests:"MISSÕES DIÁRIAS", bestLevel:"Melhor nível", bestScore:"Melhor pontuação", runs:"Partidas", battleCards:"SUAS CARTAS DE BATALHA", openPacks:"ABRIR PACOTES", skip:"PULAR ▶", getReady:"PREPARE-SE!", level:"NÍVEL", boss:"CHEFE FINAL", breathe:"Respire", choose:"Escolha seu idioma", guest:"Sem login — jogue como convidado agora!", nickname:"Seu apelido?", tagline:"10 mapas · 100 armadilhas · cartas · GRÁTIS para sempre 🎮", vsReal:"contra jogadores reais", winPrizes:"8 jogadores · ganhe 🪙💎", settings:"CONFIGURAÇÕES", language:"Idioma" },
  fr: { play:"JOUER !", daily:"QUOTIDIEN", map:"CARTE", tournament:"TOURNOI", live:"1v1 EN DIRECT", cards:"Cartes", shop:"Boutique", home:"Accueil", team:"Équipe", wheel:"ROUE", ranks:"CLASSEMENT", invite:"INVITER", quests:"QUÊTES DU JOUR", bestLevel:"Meilleur niveau", bestScore:"Meilleur score", runs:"Parties", battleCards:"TES CARTES DE COMBAT", openPacks:"OUVRIR DES PAQUETS", skip:"PASSER ▶", getReady:"PRÉPARE-TOI !", level:"NIVEAU", boss:"BOSS FINAL", breathe:"Respire", choose:"Choisis ta langue", guest:"Sans inscription — joue en invité maintenant !", nickname:"Ton pseudo ?", tagline:"10 cartes · 100 pièges · cartes · GRATUIT pour toujours 🎮", vsReal:"contre de vrais joueurs", winPrizes:"8 joueurs · gagne 🪙💎", settings:"RÉGLAGES", language:"Langue" },
  de: { play:"SPIELEN!", daily:"TÄGLICH", map:"KARTE", tournament:"TURNIER", live:"1v1 LIVE", cards:"Karten", shop:"Shop", home:"Start", team:"Team", wheel:"RAD", ranks:"RANGLISTE", invite:"EINLADEN", quests:"TAGESAUFGABEN", bestLevel:"Bestes Level", bestScore:"Beste Punkte", runs:"Spiele", battleCards:"DEINE KAMPFKARTEN", openPacks:"PACKS ÖFFNEN", skip:"ÜBERSPRINGEN ▶", getReady:"MACH DICH BEREIT!", level:"LEVEL", boss:"ENDBOSS", breathe:"Atme", choose:"Wähle deine Sprache", guest:"Kein Login nötig — spiel jetzt als Gast!", nickname:"Dein Spitzname?", tagline:"10 Karten · 100 Fallen · Kampfkarten · für immer GRATIS 🎮", vsReal:"gegen echte Spieler", winPrizes:"8 Spieler · gewinne 🪙💎", settings:"EINSTELLUNGEN", language:"Sprache" },
  hi: { play:"अभी खेलो!", daily:"रोज़ाना", map:"मैप", tournament:"टूर्नामेंट", live:"1v1 लाइव", cards:"कार्ड", shop:"दुकान", home:"होम", team:"टीम", wheel:"पहिया", ranks:"रैंक", invite:"बुलाओ", quests:"रोज़ के क्वेस्ट", bestLevel:"सबसे अच्छा लेवल", bestScore:"सबसे अच्छा स्कोर", runs:"गेम", battleCards:"तुम्हारे बैटल कार्ड", openPacks:"पैक खोलो", skip:"छोड़ो ▶", getReady:"तैयार हो जाओ!", level:"लेवल", boss:"आखिरी बॉस", breathe:"साँस लो", choose:"अपनी भाषा चुनो", guest:"लॉगिन नहीं चाहिए — अभी गेस्ट बनकर खेलो!", nickname:"तुम्हारा नाम?", tagline:"10 मैप · 100 जाल · बैटल कार्ड · हमेशा मुफ़्त 🎮", vsReal:"असली खिलाड़ियों से", winPrizes:"8 खिलाड़ी · जीतो 🪙💎", settings:"सेटिंग्स", language:"भाषा" },
  tr: { play:"HEMEN OYNA!", daily:"GÜNLÜK", map:"HARİTA", tournament:"TURNUVA", live:"1v1 CANLI", cards:"Kartlar", shop:"Mağaza", home:"Ana Sayfa", team:"Takım", wheel:"ÇARK", ranks:"SIRALAMA", invite:"DAVET ET", quests:"GÜNLÜK GÖREVLER", bestLevel:"En iyi seviye", bestScore:"En iyi skor", runs:"Oyun", battleCards:"SAVAŞ KARTLARIN", openPacks:"PAKET AÇ", skip:"GEÇ ▶", getReady:"HAZIR OL!", level:"SEVİYE", boss:"FİNAL BOSSU", breathe:"Nefes al", choose:"Dilini seç", guest:"Giriş yok — hemen misafir olarak oyna!", nickname:"Kullanıcı adın?", tagline:"10 harita · 100 tuzak · savaş kartları · sonsuza dek ÜCRETSİZ 🎮", vsReal:"gerçek oyunculara karşı", winPrizes:"8 oyuncu · kazan 🪙💎", settings:"AYARLAR", language:"Dil" },
};

export const t = (lang, key) => D[lang]?.[key] || D.en[key] || key;

// How to play each level — shown in the 5-second intro.
export const LEVEL_HOW = {
  en: ["Stop the timer at exactly 5.00 seconds!","Tap the COLOR of the ink — not the word!","Memorize the code, then type it!","One shape vanished. Tap the missing one!","Tap the stars ⭐ — never touch a bomb 💣","✋ WAIT… do not tap! When it turns GREEN, TAP fast!","Find the one emoji that's different!","🎯 Find the secret number! Guess, get HIGHER/LOWER hints, guess smarter.","Type the word BACKWARDS!","Answer fast and dodge the decoy buttons!"],
  he: ["עצור את הטיימר בדיוק ב־5.00 שניות!","לחץ על צבע הדיו — לא על המילה!","זכור את הקוד ואז הקלד אותו!","צורה אחת נעלמה. לחץ על החסרה!","לחץ על הכוכבים ⭐ — אל תיגע בפצצה 💣","✋ חכה… אל תלחץ! כשהמסך נהיה ירוק, לחץ מהר!","מצא את האימוג'י השונה!","🎯 מצא את המספר הסודי! נחש, קבל רמז גבוה/נמוך, ונחש חכם יותר.","הקלד את המילה מהסוף להתחלה!","ענה מהר והימנע מכפתורי ההטעיה!"],
  ar: ["أوقف المؤقّت عند 5.00 ثوانٍ بالضبط!","اضغط لون الحبر — لا الكلمة!","احفظ الرمز ثم اكتبه!","اختفى شكل واحد. اضغط الشكل الناقص!","اضغط النجوم ⭐ — لا تلمس القنبلة 💣","انتظر الأخضر ثم اضغط بسرعة. احذر الومضات الكاذبة!","اعثر على الإيموجي المختلف!","🎯 اعثر على الرقم السري! خمّن واحصل على تلميح أعلى/أقل.","اكتب الكلمة بالعكس!","أجب بسرعة وتجنّب الأزرار الخادعة!"],
  ru: ["Останови таймер ровно на 5.00 секунды!","Нажимай на ЦВЕТ чернил, а не на слово!","Запомни код и введи его!","Одна фигура исчезла. Нажми недостающую!","Нажимай звёзды ⭐ — не трогай бомбу 💣","Жди ЗЕЛЁНЫЙ и жми БЫСТРО. Осторожно, ложные вспышки!","Найди отличающийся эмодзи!","🎯 Найди секретное число! Подсказки ВЫШЕ/НИЖЕ помогут.","Напиши слово НАОБОРОТ!","Отвечай быстро и избегай кнопок-обманок!"],
  es: ["¡Detén el temporizador en exactamente 5.00 segundos!","Toca el COLOR de la tinta, ¡no la palabra!","Memoriza el código y escríbelo","Una forma desapareció. ¡Toca la que falta!","Toca las estrellas ⭐ — nunca la bomba 💣","Espera el VERDE y toca RÁPIDO. ¡Cuidado con destellos falsos!","¡Encuentra el emoji diferente!","🎯 ¡Encuentra el número secreto con pistas MAYOR/MENOR!","¡Escribe la palabra AL REVÉS!","¡Responde rápido y evita los botones trampa!"],
  pt: ["Pare o cronômetro em exatamente 5,00 segundos!","Toque na COR da tinta — não na palavra!","Memorize o código e digite","Uma forma sumiu. Toque na que falta!","Toque nas estrelas ⭐ — nunca na bomba 💣","Espere o VERDE e toque RÁPIDO. Cuidado com flashes falsos!","Encontre o emoji diferente!","🎯 Encontre o número secreto com dicas MAIOR/MENOR!","Digite a palavra AO CONTRÁRIO!","Responda rápido e evite os botões falsos!"],
  fr: ["Arrête le chrono à exactement 5,00 secondes !","Touche la COULEUR de l'encre, pas le mot !","Mémorise le code puis tape-le !","Une forme a disparu. Touche celle qui manque !","Touche les étoiles ⭐ — jamais la bombe 💣","Attends le VERT puis touche VITE. Attention aux faux flashs !","Trouve l'emoji différent !","🎯 Trouve le nombre secret avec les indices PLUS/MOINS !","Écris le mot À L'ENVERS !","Réponds vite et évite les boutons pièges !"],
  de: ["Stoppe die Zeit bei genau 5,00 Sekunden!","Tippe die FARBE der Tinte — nicht das Wort!","Merk dir den Code und tippe ihn ein!","Eine Form ist weg. Tippe die fehlende!","Tippe die Sterne ⭐ — nie die Bombe 💣","Warte auf GRÜN, dann SCHNELL tippen. Vorsicht, falsche Blitze!","Finde das andere Emoji!","🎯 Finde die Geheimzahl mit HÖHER/TIEFER-Hinweisen!","Schreibe das Wort RÜCKWÄRTS!","Antworte schnell und meide die Köder-Knöpfe!"],
  hi: ["टाइमर को ठीक 5.00 सेकंड पर रोको!","स्याही के रंग पर टैप करो — शब्द पर नहीं!","कोड याद करो, फिर टाइप करो!","एक आकृति गायब है। गायब वाली पर टैप करो!","सितारों ⭐ पर टैप करो — बम 💣 को कभी मत छुओ","हरे का इंतज़ार करो, फिर तेज़ टैप करो। नकली चमक से सावधान!","अलग इमोजी ढूँढो!","🎯 गुप्त नंबर ढूँढो! ऊपर/नीचे के संकेत मिलेंगे।","शब्द को उल्टा लिखो!","तेज़ जवाब दो और नकली बटनों से बचो!"],
  tr: ["Zamanlayıcıyı tam 5.00 saniyede durdur!","Mürekkebin RENGİNE dokun — kelimeye değil!","Kodu ezberle, sonra yaz!","Bir şekil kayboldu. Eksik olana dokun!","Yıldızlara ⭐ dokun — bombaya 💣 asla dokunma","YEŞİLİ bekle, sonra HIZLI dokun. Sahte ışıklara dikkat!","Farklı emojiyi bul!","🎯 Gizli sayıyı bul! YUKARI/AŞAĞI ipuçları yardım eder.","Kelimeyi TERSTEN yaz!","Hızlı cevap ver, sahte düğmelerden kaç!"],
};
export const levelHow = (lang, level) => (LEVEL_HOW[lang] || LEVEL_HOW.en)[level - 1];
