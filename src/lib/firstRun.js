// First-run experience: coach tips for traps 1-3, a one-time celebration
// for the first trap ever beaten, and one clear next goal at every step.
// Pure presentation — no economy, difficulty or reward changes. Strings
// live here (like OnboardingTour) and scripts/audit.mjs checks key +
// {placeholder} parity across all 10 languages.

export const FIRST_WIN_KEY = "imp10_first_win_done";

/**
 * How long the level intro stays before auto-starting. New traps and
 * the tutorial get reading time; traps the player has already reached
 * (best_level) and same-level retries start fast — a fixed 5s wall
 * before every trap of every run was the biggest flow killer.
 */
export function introSeconds({ level, attempt = 0, firstRun = false, bestLevel = 0, celebrateFirstWin = false } = {}) {
  const lv = Math.min(10, Math.max(1, Math.floor(level) || 1));
  if (attempt > 0) return lv === 10 ? 3 : 1.6; // retry is instant, even in tutorial
  if (celebrateFirstWin) return 6;
  if (firstRun && lv <= 3) return 6;
  if (lv === 10) return bestLevel >= 10 ? 4 : 8;
  if (lv <= bestLevel) return 2.2;
  return 5;
}

/** A profile that has never finished a run is on its first run. */
export function isFirstRunProfile(profile) {
  return Boolean(profile) && (profile.games_played || 0) === 0;
}

export function hasCelebratedFirstWin() {
  try { return window.localStorage.getItem(FIRST_WIN_KEY) === "1"; }
  catch { return false; }
}

export function markFirstWinCelebrated() {
  try { window.localStorage.setItem(FIRST_WIN_KEY, "1"); } catch { /* ignore */ }
}

export const FIRST_RUN_STRINGS = {
  en: {
    coach: "🦊 COACH TIP",
    tip1: "Watch the timer to 2.00, then count 3… 4… 5 in your head and tap on 5!",
    tip2: "Ignore what the word says — tap the button matching the INK color. Slow is fast: a wrong tap resets your streak!",
    tip3: "Chunk the code into 3 + 4 digits and whisper it twice before it hides!",
    goal1: "🎯 Goal: beat Trap 1 → unlock Trap 2",
    goal2: "🎯 Goal: beat Trap 2 → 2 of your first 3 traps done",
    goal3: "🎯 Goal: beat Trap 3 → tutorial done, the real town begins!",
    firstWin: "🎉 FIRST TRAP BEATEN!",
    firstWinSub: "You did it! Next goal: Trap {n} — same hearts, brand-new trick.",
    endGoal: "🎯 NEXT GOAL: reach Level {n} again — and beat it this time!",
    endGoalWon: "🎯 NEXT GOAL: win again, or try today's Daily Challenge!",
    failGoal: "🎯 Goal: beat Level {n} — retrying is free and instant.",
  },
  he: {
    coach: "🦊 טיפ מהמאמן",
    tip1: "עקוב אחרי הטיימר עד 2.00, ואז ספור בראש 3… 4… 5 ולחץ ב־5!",
    tip2: "התעלם ממה שהמילה אומרת — לחץ על הכפתור בצבע הדיו. לאט זה מהר: לחיצה שגויה מאפסת את הרצף!",
    tip3: "חלק את הקוד ל־3 + 4 ספרות ולחש אותו פעמיים לפני שהוא נעלם!",
    goal1: "🎯 יעד: נצח את מלכודת 1 ← פתח את מלכודת 2",
    goal2: "🎯 יעד: נצח את מלכודת 2 ← 2 מתוך 3 המלכודות הראשונות הושלמו",
    goal3: "🎯 יעד: נצח את מלכודת 3 ← ההדרכה נגמרה, העיר האמיתית מתחילה!",
    firstWin: "🎉 המלכודת הראשונה נוצחה!",
    firstWinSub: "הצלחת! היעד הבא: מלכודת {n} — אותם לבבות, טריק חדש לגמרי.",
    endGoal: "🎯 היעד הבא: הגע שוב לשלב {n} — והפעם נצח אותו!",
    endGoalWon: "🎯 היעד הבא: נצח שוב, או נסה את האתגר היומי של היום!",
    failGoal: "🎯 יעד: נצח את שלב {n} — ניסיון חוזר הוא חינם ומיידי.",
  },
  ar: {
    coach: "🦊 نصيحة المدرب",
    tip1: "راقب المؤقّت حتى 2.00، ثم عدّ في رأسك 3… 4… 5 واضغط عند 5!",
    tip2: "تجاهل معنى الكلمة — اضغط الزر بلون الحبر. البطء سرعة: الضغطة الخاطئة تصفّر سلسلتك!",
    tip3: "قسّم الرمز إلى 3 + 4 أرقام واهمِسه مرتين قبل أن يختفي!",
    goal1: "🎯 الهدف: اهزم الفخ 1 ← افتح الفخ 2",
    goal2: "🎯 الهدف: اهزم الفخ 2 ← أنجزت 2 من أول 3 فخاخ",
    goal3: "🎯 الهدف: اهزم الفخ 3 ← انتهى التدريب، تبدأ المدينة الحقيقية!",
    firstWin: "🎉 هزمت أول فخ!",
    firstWinSub: "نجحت! الهدف التالي: الفخ {n} — نفس القلوب، خدعة جديدة تمامًا.",
    endGoal: "🎯 الهدف التالي: صل إلى المستوى {n} مجددًا — واهزمه هذه المرة!",
    endGoalWon: "🎯 الهدف التالي: اربح مجددًا، أو جرّب تحدي اليوم!",
    failGoal: "🎯 الهدف: اهزم المستوى {n} — إعادة المحاولة مجانية وفورية.",
  },
  ru: {
    coach: "🦊 СОВЕТ ТРЕНЕРА",
    tip1: "Следи за таймером до 2.00, потом считай про себя 3… 4… 5 и жми на 5!",
    tip2: "Не читай слово — жми кнопку цвета ЧЕРНИЛ. Медленно — значит быстро: ошибка сбрасывает серию!",
    tip3: "Разбей код на 3 + 4 цифры и прошепчи его дважды, пока он не исчез!",
    goal1: "🎯 Цель: пройди ловушку 1 → открой ловушку 2",
    goal2: "🎯 Цель: пройди ловушку 2 → 2 из первых 3 готовы",
    goal3: "🎯 Цель: пройди ловушку 3 → обучение окончено, начинается настоящий город!",
    firstWin: "🎉 ПЕРВАЯ ЛОВУШКА ПРОЙДЕНА!",
    firstWinSub: "Получилось! Следующая цель: ловушка {n} — те же сердца, новый трюк.",
    endGoal: "🎯 СЛЕДУЮЩАЯ ЦЕЛЬ: снова дойди до уровня {n} — и пройди его!",
    endGoalWon: "🎯 СЛЕДУЮЩАЯ ЦЕЛЬ: выиграй ещё раз или попробуй ежедневный вызов!",
    failGoal: "🎯 Цель: пройди уровень {n} — повтор бесплатный и мгновенный.",
  },
  es: {
    coach: "🦊 CONSEJO DEL ENTRENADOR",
    tip1: "Mira el temporizador hasta 2.00, cuenta 3… 4… 5 en tu cabeza y toca en el 5.",
    tip2: "Ignora lo que dice la palabra: toca el botón del color de la TINTA. Despacio es rápido: un error reinicia tu racha.",
    tip3: "Divide el código en 3 + 4 dígitos y susúrralo dos veces antes de que se oculte.",
    goal1: "🎯 Meta: supera la trampa 1 → desbloquea la trampa 2",
    goal2: "🎯 Meta: supera la trampa 2 → 2 de tus 3 primeras trampas",
    goal3: "🎯 Meta: supera la trampa 3 → fin del tutorial, ¡empieza la ciudad de verdad!",
    firstWin: "🎉 ¡PRIMERA TRAMPA SUPERADA!",
    firstWinSub: "¡Lo lograste! Siguiente meta: trampa {n}, mismos corazones, truco nuevo.",
    endGoal: "🎯 SIGUIENTE META: llega otra vez al nivel {n}… ¡y supéralo esta vez!",
    endGoalWon: "🎯 SIGUIENTE META: gana otra vez o prueba el desafío diario de hoy.",
    failGoal: "🎯 Meta: supera el nivel {n}; reintentar es gratis e instantáneo.",
  },
  pt: {
    coach: "🦊 DICA DO TREINADOR",
    tip1: "Olhe o cronômetro até 2.00, conte 3… 4… 5 na cabeça e toque no 5!",
    tip2: "Ignore o que a palavra diz — toque no botão da cor da TINTA. Devagar é rápido: um erro zera sua sequência!",
    tip3: "Divida o código em 3 + 4 dígitos e sussurre duas vezes antes que ele suma!",
    goal1: "🎯 Meta: vença a armadilha 1 → desbloqueie a armadilha 2",
    goal2: "🎯 Meta: vença a armadilha 2 → 2 das suas 3 primeiras armadilhas",
    goal3: "🎯 Meta: vença a armadilha 3 → tutorial concluído, a cidade de verdade começa!",
    firstWin: "🎉 PRIMEIRA ARMADILHA VENCIDA!",
    firstWinSub: "Você conseguiu! Próxima meta: armadilha {n} — mesmos corações, truque novo.",
    endGoal: "🎯 PRÓXIMA META: chegue de novo ao nível {n} — e vença desta vez!",
    endGoalWon: "🎯 PRÓXIMA META: vença de novo ou tente o desafio diário de hoje!",
    failGoal: "🎯 Meta: vença o nível {n} — tentar de novo é grátis e instantâneo.",
  },
  fr: {
    coach: "🦊 CONSEIL DU COACH",
    tip1: "Regarde le chrono jusqu'à 2.00, compte 3… 4… 5 dans ta tête et tape à 5 !",
    tip2: "Ignore le mot : tape le bouton de la couleur de l'ENCRE. Lentement, c'est vite : une erreur remet ta série à zéro !",
    tip3: "Coupe le code en 3 + 4 chiffres et murmure-le deux fois avant qu'il disparaisse !",
    goal1: "🎯 Objectif : bats le piège 1 → débloque le piège 2",
    goal2: "🎯 Objectif : bats le piège 2 → 2 de tes 3 premiers pièges",
    goal3: "🎯 Objectif : bats le piège 3 → tutoriel terminé, la vraie ville commence !",
    firstWin: "🎉 PREMIER PIÈGE BATTU !",
    firstWinSub: "Tu l'as fait ! Prochain objectif : piège {n} — mêmes cœurs, nouveau tour.",
    endGoal: "🎯 PROCHAIN OBJECTIF : reviens au niveau {n}… et bats-le cette fois !",
    endGoalWon: "🎯 PROCHAIN OBJECTIF : gagne encore, ou tente le défi du jour !",
    failGoal: "🎯 Objectif : bats le niveau {n} — réessayer est gratuit et instantané.",
  },
  de: {
    coach: "🦊 TRAINER-TIPP",
    tip1: "Schau auf die Uhr bis 2.00, zähle im Kopf 3… 4… 5 und tippe bei 5!",
    tip2: "Ignoriere das Wort — tippe den Knopf in der TINTENfarbe. Langsam ist schnell: ein Fehler setzt deine Serie zurück!",
    tip3: "Teile den Code in 3 + 4 Ziffern und flüstere ihn zweimal, bevor er verschwindet!",
    goal1: "🎯 Ziel: Schaffe Falle 1 → schalte Falle 2 frei",
    goal2: "🎯 Ziel: Schaffe Falle 2 → 2 deiner ersten 3 Fallen erledigt",
    goal3: "🎯 Ziel: Schaffe Falle 3 → Tutorial geschafft, die echte Stadt beginnt!",
    firstWin: "🎉 ERSTE FALLE GESCHAFFT!",
    firstWinSub: "Geschafft! Nächstes Ziel: Falle {n} — gleiche Herzen, neuer Trick.",
    endGoal: "🎯 NÄCHSTES ZIEL: Erreiche Level {n} wieder — und schaffe es diesmal!",
    endGoalWon: "🎯 NÄCHSTES ZIEL: Gewinne noch einmal oder versuch die Tages-Challenge!",
    failGoal: "🎯 Ziel: Schaffe Level {n} — Wiederholen ist gratis und sofort.",
  },
  hi: {
    coach: "🦊 कोच की टिप",
    tip1: "टाइमर को 2.00 तक देखो, फिर मन में 3… 4… 5 गिनो और 5 पर दबाओ!",
    tip2: "शब्द का मतलब भूल जाओ — स्याही के रंग वाला बटन दबाओ। धीरे ही तेज़ है: गलत दबाने से स्ट्रीक रीसेट हो जाती है!",
    tip3: "कोड को 3 + 4 अंकों में बाँटो और छिपने से पहले दो बार फुसफुसाओ!",
    goal1: "🎯 लक्ष्य: जाल 1 जीतो → जाल 2 खोलो",
    goal2: "🎯 लक्ष्य: जाल 2 जीतो → पहले 3 में से 2 पूरे",
    goal3: "🎯 लक्ष्य: जाल 3 जीतो → ट्यूटोरियल पूरा, असली शहर शुरू!",
    firstWin: "🎉 पहला जाल जीता!",
    firstWinSub: "हो गया! अगला लक्ष्य: जाल {n} — वही दिल, बिल्कुल नई चाल।",
    endGoal: "🎯 अगला लक्ष्य: फिर स्तर {n} तक पहुँचो — और इस बार उसे जीतो!",
    endGoalWon: "🎯 अगला लक्ष्य: फिर जीतो, या आज की डेली चुनौती आज़माओ!",
    failGoal: "🎯 लक्ष्य: स्तर {n} जीतो — दोबारा कोशिश मुफ़्त और तुरंत है।",
  },
  tr: {
    coach: "🦊 KOÇ İPUCU",
    tip1: "Zamanlayıcıyı 2.00'a kadar izle, sonra içinden 3… 4… 5 say ve 5'te dokun!",
    tip2: "Kelimenin anlamını boş ver — MÜREKKEP rengindeki düğmeye dokun. Yavaş hızlıdır: yanlış dokunuş serini sıfırlar!",
    tip3: "Kodu 3 + 4 hane diye böl ve kaybolmadan önce iki kez fısılda!",
    goal1: "🎯 Hedef: Tuzak 1'i geç → Tuzak 2'yi aç",
    goal2: "🎯 Hedef: Tuzak 2'yi geç → ilk 3 tuzağın 2'si tamam",
    goal3: "🎯 Hedef: Tuzak 3'ü geç → eğitim bitti, gerçek kasaba başlıyor!",
    firstWin: "🎉 İLK TUZAK GEÇİLDİ!",
    firstWinSub: "Başardın! Sonraki hedef: Tuzak {n} — aynı kalpler, yepyeni numara.",
    endGoal: "🎯 SONRAKİ HEDEF: {n}. seviyeye tekrar ulaş — ve bu kez geç!",
    endGoalWon: "🎯 SONRAKİ HEDEF: tekrar kazan ya da bugünün günlük meydan okumasını dene!",
    failGoal: "🎯 Hedef: {n}. seviyeyi geç — tekrar denemek ücretsiz ve anında.",
  },
};

/** fr(lang, "tip1") / fr(lang, "firstWinSub", { n: 2 }) */
export function fr(lang, key, vars = {}) {
  const s = (FIRST_RUN_STRINGS[lang] || FIRST_RUN_STRINGS.en)[key]
    || FIRST_RUN_STRINGS.en[key] || key;
  return s.replace(/\{(\w+)\}/g, (_, k) => String(vars[k] ?? `{${k}}`));
}
