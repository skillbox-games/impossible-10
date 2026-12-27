// v46 strings: six more mini-games so every map 2-10 has at least
// three traps that are truly different from the classic baseline.
const D = {
  en: {
    pairsName: "Memory Pairs", pairsHow: "Flip the cards and find every matching pair before time runs out!", pairsPrompt: "Find the pairs!", pairsFail: "Time up! The pairs stayed hidden.",
    countName: "Flash Count", countHow: "Dots flash for a moment — count them, then tap the right number!", countPrompt: "How many dots?", countFail: "Wrong count! The dots fooled you.",
    sortName: "Size Sort", sortHow: "Tap the shapes from smallest to biggest. One wrong tap = death!", sortPrompt: "Smallest first!", sortFail: "Wrong size! Order matters here.",
    nextName: "What Next?", nextHow: "Look at the pattern and tap what comes next!", nextPrompt: "What comes next?", nextFail: "Wrong! The pattern broke.",
    balanceName: "Balance Beam", balanceHow: "Tap left and right to keep the needle inside the green zone!", balancePrompt: "Keep it balanced!", balanceFail: "You lost balance!",
    whackName: "Whack the Target", whackHow: "Tap only the target when it pops up. Never tap the bomb!", whackPrompt: "Whack only the target!", whackFail: "Boom! Wrong target.",
    newTrapsHere: "New traps on this map",
  },
  he: {
    pairsName: "זוגות זיכרון", pairsHow: "הפכו את הקלפים ומצאו את כל הזוגות התואמים לפני שהזמן נגמר!", pairsPrompt: "מצאו את הזוגות!", pairsFail: "הזמן נגמר! הזוגות נשארו מוסתרים.",
    countName: "ספירת הבזק", countHow: "נקודות מבזיקות לרגע — ספרו אותן ולחצו על המספר הנכון!", countPrompt: "כמה נקודות?", countFail: "ספירה שגויה! הנקודות הטעו אתכם.",
    sortName: "מיון גדלים", sortHow: "לחצו על הצורות מהקטנה לגדולה. לחיצה שגויה אחת = מוות!", sortPrompt: "הקטנה קודם!", sortFail: "גודל שגוי! הסדר חשוב כאן.",
    nextName: "מה הבא?", nextHow: "הסתכלו על התבנית ולחצו על מה שמגיע אחריה!", nextPrompt: "מה מגיע עכשיו?", nextFail: "שגוי! התבנית נשברה.",
    balanceName: "קורת איזון", balanceHow: "לחצו שמאלה וימינה כדי לשמור את המחט בתוך האזור הירוק!", balancePrompt: "שמרו על האיזון!", balanceFail: "איבדתם את האיזון!",
    whackName: "הכו במטרה", whackHow: "לחצו רק על המטרה כשהיא קופצת. אף פעם לא על הפצצה!", whackPrompt: "הכו רק במטרה!", whackFail: "בום! מטרה שגויה.",
    newTrapsHere: "מלכודות חדשות במפה הזאת",
  },
  ar: {
    pairsName: "أزواج الذاكرة", pairsHow: "اقلب البطاقات واعثر على كل الأزواج المتطابقة قبل انتهاء الوقت!", pairsPrompt: "اعثر على الأزواج!", pairsFail: "انتهى الوقت! بقيت الأزواج مخفية.",
    countName: "عدّ الوميض", countHow: "تومض النقاط لحظة — عدّها ثم اضغط الرقم الصحيح!", countPrompt: "كم نقطة؟", countFail: "عدّ خاطئ! خدعتك النقاط.",
    sortName: "فرز الأحجام", sortHow: "اضغط الأشكال من الأصغر إلى الأكبر. ضغطة خاطئة واحدة = موت!", sortPrompt: "الأصغر أولًا!", sortFail: "حجم خاطئ! الترتيب مهم هنا.",
    nextName: "ما التالي؟", nextHow: "انظر إلى النمط واضغط ما يأتي بعده!", nextPrompt: "ما الذي يأتي الآن؟", nextFail: "خاطئ! انكسر النمط.",
    balanceName: "عارضة التوازن", balanceHow: "اضغط يسارًا ويمينًا لإبقاء الإبرة داخل المنطقة الخضراء!", balancePrompt: "حافظ على التوازن!", balanceFail: "فقدت التوازن!",
    whackName: "اضرب الهدف", whackHow: "اضغط فقط على الهدف عندما يظهر. أبدًا لا تضغط القنبلة!", whackPrompt: "اضرب الهدف فقط!", whackFail: "بوم! هدف خاطئ.",
    newTrapsHere: "فخاخ جديدة في هذه الخريطة",
  },
  ru: {
    pairsName: "Пары памяти", pairsHow: "Переворачивай карты и найди все одинаковые пары до конца времени!", pairsPrompt: "Найди пары!", pairsFail: "Время вышло! Пары остались скрыты.",
    countName: "Счёт вспышки", countHow: "Точки вспыхнут на миг — сосчитай их и нажми верное число!", countPrompt: "Сколько точек?", countFail: "Неверный счёт! Точки тебя обманули.",
    sortName: "Сортировка размеров", sortHow: "Нажимай фигуры от самой маленькой к самой большой. Одна ошибка = смерть!", sortPrompt: "Сначала самая маленькая!", sortFail: "Неверный размер! Порядок важен.",
    nextName: "Что дальше?", nextHow: "Посмотри на узор и нажми то, что идёт дальше!", nextPrompt: "Что идёт дальше?", nextFail: "Неверно! Узор сломался.",
    balanceName: "Балка равновесия", balanceHow: "Нажимай влево и вправо, чтобы стрелка оставалась в зелёной зоне!", balancePrompt: "Держи равновесие!", balanceFail: "Ты потерял равновесие!",
    whackName: "Бей по цели", whackHow: "Нажимай только на цель, когда она появляется. Никогда не на бомбу!", whackPrompt: "Бей только по цели!", whackFail: "Бум! Не та цель.",
    newTrapsHere: "Новые ловушки на этой карте",
  },
  es: {
    pairsName: "Parejas de memoria", pairsHow: "¡Voltea las cartas y encuentra todas las parejas antes de que acabe el tiempo!", pairsPrompt: "¡Encuentra las parejas!", pairsFail: "¡Se acabó el tiempo! Las parejas quedaron ocultas.",
    countName: "Cuenta el destello", countHow: "Los puntos brillan un instante: cuéntalos y toca el número correcto.", countPrompt: "¿Cuántos puntos?", countFail: "¡Cuenta incorrecta! Los puntos te engañaron.",
    sortName: "Ordena tamaños", sortHow: "Toca las formas de la más pequeña a la más grande. ¡Un error = muerte!", sortPrompt: "¡La más pequeña primero!", sortFail: "¡Tamaño incorrecto! El orden importa.",
    nextName: "¿Qué sigue?", nextHow: "Mira el patrón y toca lo que viene después.", nextPrompt: "¿Qué viene ahora?", nextFail: "¡Incorrecto! El patrón se rompió.",
    balanceName: "Viga de equilibrio", balanceHow: "Toca izquierda y derecha para mantener la aguja en la zona verde.", balancePrompt: "¡Mantén el equilibrio!", balanceFail: "¡Perdiste el equilibrio!",
    whackName: "Golpea el objetivo", whackHow: "Toca solo el objetivo cuando aparezca. ¡Nunca la bomba!", whackPrompt: "¡Solo el objetivo!", whackFail: "¡Bum! Objetivo incorrecto.",
    newTrapsHere: "Trampas nuevas en este mapa",
  },
  pt: {
    pairsName: "Pares da memória", pairsHow: "Vire as cartas e encontre todos os pares iguais antes do tempo acabar!", pairsPrompt: "Encontre os pares!", pairsFail: "O tempo acabou! Os pares ficaram escondidos.",
    countName: "Conte o flash", countHow: "Os pontos piscam por um instante — conte e toque no número certo!", countPrompt: "Quantos pontos?", countFail: "Contagem errada! Os pontos te enganaram.",
    sortName: "Ordene tamanhos", sortHow: "Toque nas formas da menor para a maior. Um erro = morte!", sortPrompt: "A menor primeiro!", sortFail: "Tamanho errado! A ordem importa.",
    nextName: "O que vem depois?", nextHow: "Olhe o padrão e toque no que vem a seguir!", nextPrompt: "O que vem agora?", nextFail: "Errado! O padrão quebrou.",
    balanceName: "Trave de equilíbrio", balanceHow: "Toque esquerda e direita para manter a agulha na zona verde!", balancePrompt: "Mantenha o equilíbrio!", balanceFail: "Você perdeu o equilíbrio!",
    whackName: "Acerte o alvo", whackHow: "Toque só no alvo quando ele aparecer. Nunca na bomba!", whackPrompt: "Só o alvo!", whackFail: "Bum! Alvo errado.",
    newTrapsHere: "Armadilhas novas neste mapa",
  },
  fr: {
    pairsName: "Paires mémoire", pairsHow: "Retourne les cartes et trouve toutes les paires avant la fin du temps !", pairsPrompt: "Trouve les paires !", pairsFail: "Temps écoulé ! Les paires sont restées cachées.",
    countName: "Compte l'éclair", countHow: "Les points brillent un instant — compte-les et touche le bon nombre !", countPrompt: "Combien de points ?", countFail: "Mauvais compte ! Les points t'ont trompé.",
    sortName: "Trie les tailles", sortHow: "Touche les formes de la plus petite à la plus grande. Une erreur = mort !", sortPrompt: "La plus petite d'abord !", sortFail: "Mauvaise taille ! L'ordre compte.",
    nextName: "Et ensuite ?", nextHow: "Regarde le motif et touche ce qui vient après !", nextPrompt: "Qu'est-ce qui vient ?", nextFail: "Faux ! Le motif est cassé.",
    balanceName: "Poutre d'équilibre", balanceHow: "Touche gauche et droite pour garder l'aiguille dans la zone verte !", balancePrompt: "Garde l'équilibre !", balanceFail: "Tu as perdu l'équilibre !",
    whackName: "Frappe la cible", whackHow: "Touche seulement la cible quand elle apparaît. Jamais la bombe !", whackPrompt: "Seulement la cible !", whackFail: "Boum ! Mauvaise cible.",
    newTrapsHere: "Nouvelles pièges sur cette carte",
  },
  de: {
    pairsName: "Memory-Paare", pairsHow: "Drehe die Karten um und finde alle gleichen Paare, bevor die Zeit um ist!", pairsPrompt: "Finde die Paare!", pairsFail: "Zeit um! Die Paare blieben versteckt.",
    countName: "Blitz zählen", countHow: "Punkte blitzen kurz auf — zähle sie und tippe die richtige Zahl!", countPrompt: "Wie viele Punkte?", countFail: "Falsch gezählt! Die Punkte haben dich getäuscht.",
    sortName: "Größen sortieren", sortHow: "Tippe die Formen von klein nach groß. Ein Fehler = Tod!", sortPrompt: "Kleinste zuerst!", sortFail: "Falsche Größe! Die Reihenfolge zählt.",
    nextName: "Was kommt als Nächstes?", nextHow: "Sieh dir das Muster an und tippe, was als Nächstes kommt!", nextPrompt: "Was kommt jetzt?", nextFail: "Falsch! Das Muster ist gebrochen.",
    balanceName: "Balancebalken", balanceHow: "Tippe links und rechts, damit die Nadel in der grünen Zone bleibt!", balancePrompt: "Halte die Balance!", balanceFail: "Du hast die Balance verloren!",
    whackName: "Triff das Ziel", whackHow: "Tippe nur auf das Ziel, wenn es auftaucht. Niemals auf die Bombe!", whackPrompt: "Nur das Ziel!", whackFail: "Bumm! Falsches Ziel.",
    newTrapsHere: "Neue Fallen auf dieser Karte",
  },
  hi: {
    pairsName: "याद जोड़ी", pairsHow: "कार्ड पलटो और समय ख़त्म होने से पहले सभी मिलती जोड़ियाँ ढूँढो!", pairsPrompt: "जोड़ियाँ ढूँढो!", pairsFail: "समय ख़त्म! जोड़ियाँ छिपी रहीं।",
    countName: "चमक गिनो", countHow: "बिंदु एक पल चमकेंगे — गिनो और सही नंबर दबाओ!", countPrompt: "कितने बिंदु?", countFail: "ग़लत गिनती! बिंदुओं ने धोखा दिया।",
    sortName: "आकार क्रम", sortHow: "आकृतियों को सबसे छोटी से सबसे बड़ी तक दबाओ। एक ग़लती = मौत!", sortPrompt: "सबसे छोटी पहले!", sortFail: "ग़लत आकार! क्रम ज़रूरी है।",
    nextName: "आगे क्या?", nextHow: "पैटर्न देखो और आगे आने वाला दबाओ!", nextPrompt: "अब क्या आएगा?", nextFail: "ग़लत! पैटर्न टूट गया।",
    balanceName: "संतुलन बीम", balanceHow: "सुई को हरे क्षेत्र में रखने के लिए बाएँ-दाएँ दबाओ!", balancePrompt: "संतुलन बनाए रखो!", balanceFail: "संतुलन बिगड़ गया!",
    whackName: "निशाना मारो", whackHow: "निशाना दिखे तभी दबाओ। बम को कभी नहीं!", whackPrompt: "सिर्फ़ निशाना!", whackFail: "धमाका! ग़लत निशाना।",
    newTrapsHere: "इस मैप पर नए जाल",
  },
  tr: {
    pairsName: "Hafıza Çiftleri", pairsHow: "Kartları çevir ve süre bitmeden tüm eş çiftleri bul!", pairsPrompt: "Çiftleri bul!", pairsFail: "Süre bitti! Çiftler gizli kaldı.",
    countName: "Flaş Sayımı", countHow: "Noktalar bir an parlar — say ve doğru sayıya dokun!", countPrompt: "Kaç nokta?", countFail: "Yanlış sayım! Noktalar seni kandırdı.",
    sortName: "Boyut Sırala", sortHow: "Şekillere en küçükten en büyüğe dokun. Bir hata = ölüm!", sortPrompt: "Önce en küçük!", sortFail: "Yanlış boyut! Sıra önemli.",
    nextName: "Sırada Ne Var?", nextHow: "Desene bak ve sonra gelene dokun!", nextPrompt: "Şimdi ne geliyor?", nextFail: "Yanlış! Desen bozuldu.",
    balanceName: "Denge Kirişi", balanceHow: "İğneyi yeşil bölgede tutmak için sol ve sağa dokun!", balancePrompt: "Dengede kal!", balanceFail: "Dengeni kaybettin!",
    whackName: "Hedefi Vur", whackHow: "Hedef çıktığında sadece ona dokun. Bombaya asla!", whackPrompt: "Sadece hedef!", whackFail: "Bum! Yanlış hedef.",
    newTrapsHere: "Bu haritada yeni tuzaklar",
  },
};

export function t6(lang, key, vars) {
  let s = D[lang]?.[key] || D.en[key] || key;
  if (vars) for (const k of Object.keys(vars)) s = s.replaceAll("{" + k + "}", () => String(vars[k]));
  return s;
}
export const I18N6_KEYS = Object.keys(D.en);
export const I18N6_LANGS = D;
