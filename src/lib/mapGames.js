// v56: EVERY map is its own game set (owner 28.12: "כל מפה שלא יהיה
// לה קשר לאחת מהמפות"). Map 1 keeps the classic 10 traps as its
// identity. Maps 2-10 never reuse a classic trap and never reuse each
// other's tasks: each of the 90 slots is a unique task (own name,
// own rule, own theme glyphs, own variant). The kind rotates by map
// (Latin square) so the same level number is a different kind of
// game on every map. Difficulty rises with map AND level: more
// rounds/items, less time (see difficultyFor). Level 10 of each map
// is that map's own boss combo; Map 10's boss is the hardest.
export const MAP_THEMES = {
  2: { glyphs: ["🐸", "🧪", "🌿", "🫧", "🍄", "🦎"], target: "🐸", bad: "☣️", en: "Toxic", he: "רעיל" },
  3: { glyphs: ["❄️", "⛄", "🧊", "🏔️", "🐧", "🎿"], target: "❄️", bad: "🔥", en: "Frozen", he: "קפוא" },
  4: { glyphs: ["🌵", "☀️", "🦂", "🏜️", "🐪", "🌴"], target: "🌵", bad: "🦂", en: "Desert", he: "מדבר" },
  5: { glyphs: ["🚀", "🪐", "👽", "⭐", "🛸", "🌙"], target: "🚀", bad: "☄️", en: "Void", he: "חלל" },
  6: { glyphs: ["🔥", "🌋", "🐲", "💥", "🌡️", "🧨"], target: "🔥", bad: "🧊", en: "Molten", he: "לוהט" },
  7: { glyphs: ["👾", "💾", "🕹️", "⚡", "📺", "🤖"], target: "👾", bad: "🐛", en: "Glitch", he: "גליץ׳" },
  8: { glyphs: ["🦑", "🐙", "🪼", "🌊", "🐚", "🦀"], target: "🦑", bad: "🦈", en: "Abyss", he: "תהום" },
  9: { glyphs: ["👑", "💎", "🏆", "🪙", "💰", "🔱"], target: "👑", bad: "🕳️", en: "Golden", he: "מוזהב" },
  10: { glyphs: ["💀", "☠️", "🩸", "⚰️", "🦇", "🕷️"], target: "💀", bad: "❤️", en: "Doom", he: "אבדון" },
};

// 9 kinds for levels 1-9, rotated per map; level 10 = boss.
export const MAP_KINDS = ["choice", "order", "memory", "count", "reflex", "pattern", "sort", "pairs", "timing"];
export const KIND_ICON = {
  choice: "🎯", order: "🔢", memory: "🧠", count: "👀", reflex: "⚡",
  pattern: "🧩", sort: "📏", pairs: "🃏", timing: "⏱️", boss: "💀",
};
// One variant per map for each kind, so even the same kind is a
// different rule on every map.
export const KIND_VARIANTS = {
  choice: ["biggest", "smallest", "even", "odd", "multiple3", "vowel", "firstAlpha", "lastAlpha", "mostSides"],
  order: ["asc", "desc", "oddAsc", "evenDesc", "lettersAsc", "lettersDesc", "sidesAsc", "sidesDesc", "tensAsc"],
  memory: ["repeat", "missing", "position", "reverse", "repeatNumbers", "missingNumber", "positionBad", "reverseNumbers", "repeatShapes"],
  count: ["target", "bad", "distinct", "sum", "notTarget", "targetRows", "badRows", "appearsOnce", "totalGlyphs"],
  reflex: ["normal", "reverseTap", "twoTargets", "noBadDeath", "badOnly", "themeDecoys", "changingTarget", "cornerTarget", "centerOrCorner"],
  pattern: ["abab", "aabb", "abc", "plusStep", "double", "lettersSkip", "minusStep", "dotsGrow", "sidesGrow"],
  sort: ["sizeAsc", "sizeDesc", "barAsc", "barDesc", "dotsAsc", "dotsDesc", "priceAsc", "tempDesc", "weightAsc"],
  pairs: ["standard", "preview", "onePair", "partners", "triplets", "deathWrong", "matchCount", "matchSize", "speedPairs"],
  timing: ["stopAt", "holdRelease", "needleZone", "countdownZero", "blinkStop", "doubleStop", "fastStop", "slowStop", "reverseCount"],
};
const KIND_NAME = {
  choice: ["Pick Right", "בחירה נכונה"], order: ["In Order", "לפי הסדר"],
  memory: ["Remember", "זיכרון"], count: ["Count Fast", "ספירה מהירה"],
  reflex: ["Reflex", "רפלקס"], pattern: ["What Next", "מה הבא"],
  sort: ["Sort It", "מיון"], pairs: ["Match Pairs", "זוגות"],
  timing: ["Perfect Stop", "עצירה מושלמת"], boss: ["BOSS", "בוס"],
};
const CHOICE_HOW = {
  biggest: ["Tap the BIGGEST number!", "לחץ על המספר הגדול ביותר!"],
  smallest: ["Tap the SMALLEST number!", "לחץ על המספר הקטן ביותר!"],
  even: ["Tap the EVEN number!", "לחץ על המספר הזוגי!"],
  odd: ["Tap the ODD number!", "לחץ על המספר האי־זוגי!"],
  multiple3: ["Tap the number divisible by 3!", "לחץ על המספר שמתחלק ב־3!"],
  vowel: ["Tap the VOWEL letter (A E I O U)!", "לחץ על אות התנועה (A E I O U)!"],
  firstAlpha: ["Tap the letter that comes FIRST in the alphabet!", "לחץ על האות הראשונה באלף־בית האנגלי!"],
  lastAlpha: ["Tap the letter that comes LAST in the alphabet!", "לחץ על האות האחרונה באלף־בית האנגלי!"],
  mostSides: ["Tap the shape with the MOST sides!", "לחץ על הצורה עם הכי הרבה צלעות!"],
};
const ORDER_HOW = {
  asc: ["Tap the numbers from SMALLEST to BIGGEST!", "לחץ על המספרים מהקטן לגדול!"],
  desc: ["Tap the numbers from BIGGEST to SMALLEST!", "לחץ על המספרים מהגדול לקטן!"],
  oddAsc: ["Tap the ODD numbers in order!", "לחץ על המספרים האי־זוגיים לפי הסדר!"],
  evenDesc: ["Tap the EVEN numbers, biggest first!", "לחץ על המספרים הזוגיים, הגדול קודם!"],
  lettersAsc: ["Tap the letters A to Z in order!", "לחץ על האותיות לפי סדר האלף־בית!"],
  lettersDesc: ["Tap the letters Z to A in order!", "לחץ על האותיות מהסוף להתחלה!"],
  sidesAsc: ["Tap shapes by sides: fewest first!", "לחץ על הצורות לפי צלעות: הכי מעט קודם!"],
  sidesDesc: ["Tap shapes by sides: most first!", "לחץ על הצורות לפי צלעות: הכי הרבה קודם!"],
  tensAsc: ["Tap the tens from SMALLEST to BIGGEST!", "לחץ על העשרות מהקטן לגדול!"],
};
const MEMORY_HOW = {
  repeat: ["Watch, then repeat the sequence in order!", "צפה, ואז חזור על הרצף לפי הסדר!"],
  missing: ["Watch! One will vanish — tap the missing one!", "צפה! אחד ייעלם — לחץ על החסר!"],
  position: ["Watch where the target hides, then tap its spot!", "צפה איפה המטרה מתחבאת, ואז לחץ על המקום שלה!"],
  reverse: ["Watch, then repeat the sequence BACKWARDS!", "צפה, ואז חזור על הרצף הפוך!"],
  repeatNumbers: ["Watch the numbers, then tap them in order!", "צפה במספרים, ואז לחץ עליהם לפי הסדר!"],
  missingNumber: ["Watch! One number will vanish — tap the missing one!", "צפה! מספר אחד ייעלם — לחץ על החסר!"],
  positionBad: ["Watch where the danger hides, then tap its spot!", "צפה איפה הסכנה מתחבאת, ואז לחץ על המקום שלה!"],
  reverseNumbers: ["Watch the numbers, then tap them BACKWARDS!", "צפה במספרים, ואז לחץ עליהם הפוך!"],
  repeatShapes: ["Watch the shapes, then repeat them in order!", "צפה בצורות, ואז חזור עליהן לפי הסדר!"],
};
const PATTERN_HOW = {
  abab: ["What comes next in the pattern?", "מה הבא בתבנית?"],
  aabb: ["What comes next in the pattern?", "מה הבא בתבנית?"],
  abc: ["What comes next in the pattern?", "מה הבא בתבנית?"],
  plusStep: ["What number comes next?", "איזה מספר בא אחר כך?"],
  double: ["What number comes next? It doubles!", "איזה מספר בא אחר כך? הוא מוכפל!"],
  lettersSkip: ["What letter comes next?", "איזו אות באה אחר כך?"],
  minusStep: ["What number comes next? It goes down!", "איזה מספר בא אחר כך? הוא יורד!"],
  dotsGrow: ["How many dots come next?", "כמה נקודות באות אחר כך?"],
  sidesGrow: ["Which shape comes next? Count the sides!", "איזו צורה באה אחר כך? ספור צלעות!"],
};
const SORT_HOW = {
  sizeAsc: ["Tap from SMALLEST to BIGGEST!", "לחץ מהקטן לגדול!"],
  sizeDesc: ["Tap from BIGGEST to SMALLEST!", "לחץ מהגדול לקטן!"],
  barAsc: ["Tap the bars SHORTEST to LONGEST!", "לחץ על הפסים מהקצר לארוך!"],
  barDesc: ["Tap the bars LONGEST to SHORTEST!", "לחץ על הפסים מהארוך לקצר!"],
  dotsAsc: ["Tap by dots: FEWEST first!", "לחץ לפי נקודות: הכי מעט קודם!"],
  dotsDesc: ["Tap by dots: MOST first!", "לחץ לפי נקודות: הכי הרבה קודם!"],
  priceAsc: ["Tap from CHEAPEST to most expensive!", "לחץ מהזול ליקר!"],
  tempDesc: ["Tap from HOTTEST to coldest!", "לחץ מהחם לקר!"],
  weightAsc: ["Tap from LIGHTEST to heaviest!", "לחץ מהקל לכבד!"],
};
const COUNT_HOW = {
  target: ["Count the {t} — tap the right number!", "ספור כמה {t} יש — לחץ על המספר הנכון!"],
  bad: ["Count the {b} — tap the right number!", "ספור כמה {b} יש — לחץ על המספר הנכון!"],
  distinct: ["How many DIFFERENT kinds are there?", "כמה סוגים שונים יש?"],
  sum: ["Count {t} plus {b} together!", "ספור {t} ועוד {b} ביחד!"],
  notTarget: ["Count everything that is NOT {t}!", "ספור את כל מה שהוא לא {t}!"],
  targetRows: ["In how many ROWS does {t} appear?", "בכמה שורות מופיע {t}?"],
  badRows: ["In how many ROWS does {b} appear?", "בכמה שורות מופיע {b}?"],
  appearsOnce: ["How many kinds appear exactly ONCE?", "כמה סוגים מופיעים בדיוק פעם אחת?"],
  totalGlyphs: ["How many symbols are there in total?", "כמה סמלים יש בסך הכול?"],
};
const REFLEX_HOW = {
  normal: ["Tap {t} fast — NEVER tap {b}!", "לחץ מהר על {t} — אף פעם לא על {b}!"],
  reverseTap: ["REVERSED! Tap {b} — NEVER tap {t}!", "הפוך! לחץ על {b} — אף פעם לא על {t}!"],
  twoTargets: ["Tap BOTH {t} every round — never {b}!", "לחץ על שני ה־{t} בכל סיבוב — אף פעם לא על {b}!"],
  noBadDeath: ["Tap {t} only — ANY wrong cell = death!", "לחץ רק על {t} — כל תא שגוי = מוות!"],
  badOnly: ["Tap {b} fast — everything else is safe to ignore!", "לחץ מהר על {b} — את השאר אפשר להתעלם!"],
  themeDecoys: ["Tap {t} among its friends — wrong friend = death!", "לחץ על {t} בין החברים שלו — חבר שגוי = מוות!"],
  changingTarget: ["The target changes every round — tap what the prompt shows!", "המטרה משתנה בכל סיבוב — לחץ על מה שמופיע למעלה!"],
  cornerTarget: ["{t} hides in a CORNER — tap it, never {b}!", "ה־{t} מתחבא בפינה — לחץ עליו, אף פעם לא על {b}!"],
  centerOrCorner: ["Tap {t} in the center or corners — never {b}!", "לחץ על {t} במרכז או בפינות — אף פעם לא על {b}!"],
};
const PAIRS_HOW = {
  standard: ["Find all the matching pairs!", "מצא את כל הזוגות התואמים!"],
  preview: ["Memorize the board, then find all pairs!", "זכור את הלוח, ואז מצא את כל הזוגות!"],
  onePair: ["Only ONE pair matches — tap both of them!", "רק זוג אחד תואם — לחץ על שניהם!"],
  partners: ["Match each symbol with its partner!", "התאם כל סמל לבן הזוג שלו!"],
  triplets: ["Find groups of THREE identical symbols!", "מצא קבוצות של שלושה סמלים זהים!"],
  deathWrong: ["Find all pairs — one wrong match = death!", "מצא את כל הזוגות — התאמה שגויה אחת = מוות!"],
  matchCount: ["Match cards with the same number of dots!", "התאם כרטיסים עם אותו מספר נקודות!"],
  matchSize: ["Match symbols of the same SIZE!", "התאם סמלים באותו גודל!"],
  speedPairs: ["Find all pairs — super fast clock!", "מצא את כל הזוגות — שעון מהיר במיוחד!"],
};
const TIMING_HOW = {
  stopAt: ["Stop the timer at the exact target shown!", "עצור את הטיימר בדיוק ביעד שמופיע!"],
  holdRelease: ["HOLD the button, release at the exact target!", "החזק את הכפתור, שחרר בדיוק ביעד!"],
  needleZone: ["Tap when the needle is inside the green zone!", "לחץ כשהמחט בתוך האזור הירוק!"],
  countdownZero: ["The timer counts DOWN — tap exactly at zero!", "הטיימר סופר לאחור — לחץ בדיוק באפס!"],
  blinkStop: ["The timer blinks — stop at the exact target!", "הטיימר מהבהב — עצור בדיוק ביעד!"],
  doubleStop: ["Stop at TWO targets, one after the other!", "עצור בשני יעדים, אחד אחרי השני!"],
  fastStop: ["FAST! Stop at the exact short target!", "מהר! עצור ביעד הקצר המדויק!"],
  slowStop: ["SLOW and steady — stop at the long target!", "לאט ובטוח — עצור ביעד הארוך!"],
  reverseCount: ["Timer runs backwards — stop at the target!", "הטיימר רץ הפוך — עצור ביעד!"],
};


// Unique task name per variant (no two maps share a task name+rule).
const VARIANT_NAME = {
  biggest:["Biggest Wins","הגדול מנצח"], smallest:["Smallest Wins","הקטן מנצח"],
  even:["Even Hunt","ציד זוגיים"], odd:["Odd Hunt","ציד אי־זוגיים"],
  multiple3:["Divisible by 3","מתחלק ב־3"], vowel:["Vowel Trap","מלכודת תנועות"],
  firstAlpha:["First Letter","האות הראשונה"], lastAlpha:["Last Letter","האות האחרונה"],
  mostSides:["Most Sides","הכי הרבה צלעות"],
  asc:["Climb Up","טיפוס למעלה"], desc:["Fall Down","נפילה למטה"],
  oddAsc:["Odd Climb","טיפוס אי־זוגי"], evenDesc:["Even Fall","נפילה זוגית"],
  lettersAsc:["A to Z","א עד ת"], lettersDesc:["Z to A","ת עד א"],
  sidesAsc:["Sides Climb","טיפוס צלעות"], sidesDesc:["Sides Fall","נפילת צלעות"],
  tensAsc:["Tens Climb","טיפוס עשרות"],
  repeat:["Echo Sequence","הד רצף"], missing:["Vanished One","הנעלם"],
  position:["Hidden Spot","המקום הנסתר"], reverse:["Reverse Echo","הד הפוך"],
  repeatNumbers:["Number Echo","הד מספרים"], missingNumber:["Vanished Number","המספר הנעלם"],
  positionBad:["Danger Spot","מקום הסכנה"], reverseNumbers:["Reverse Numbers","מספרים הפוך"],
  repeatShapes:["Shape Echo","הד צורות"],
  target:["Count Them","ספור אותם"], bad:["Count Danger","ספור סכנה"],
  distinct:["How Many Kinds","כמה סוגים"], sum:["Count Together","ספור ביחד"],
  notTarget:["Count the Rest","ספור את השאר"], targetRows:["Row Hunt","ציד שורות"],
  badRows:["Danger Rows","שורות סכנה"], appearsOnce:["Only Once","רק פעם אחת"],
  totalGlyphs:["Count Everything","ספור הכול"],
  normal:["Fast Tap","לחיצה מהירה"], reverseTap:["Reversed Tap","לחיצה הפוכה"],
  twoTargets:["Double Tap","לחיצה כפולה"], noBadDeath:["No Mistakes","בלי טעויות"],
  badOnly:["Danger Tap","לחיצת סכנה"], themeDecoys:["Find It Among Friends","מצא בין חברים"],
  changingTarget:["Changing Target","מטרה משתנה"], cornerTarget:["Corner Hunt","ציד פינות"],
  centerOrCorner:["Center or Corner","מרכז או פינה"],
  abab:["Pattern AB","תבנית AB"], aabb:["Pattern AABB","תבנית AABB"],
  abc:["Pattern ABC","תבנית ABC"], plusStep:["Numbers Grow","מספרים גדלים"],
  double:["Double Trouble","הכפלה כפולה"], lettersSkip:["Skipping Letters","אותיות מדלגות"],
  minusStep:["Numbers Shrink","מספרים קטנים"], dotsGrow:["Dots Grow","נקודות גדלות"],
  sidesGrow:["Sides Grow","צלעות גדלות"],
  sizeAsc:["Small to Big","קטן לגדול"], sizeDesc:["Big to Small","גדול לקטן"],
  barAsc:["Short to Long","קצר לארוך"], barDesc:["Long to Short","ארוך לקצר"],
  dotsAsc:["Few Dots First","מעט נקודות קודם"], dotsDesc:["Many Dots First","הרבה נקודות קודם"],
  priceAsc:["Cheapest First","הזול קודם"], tempDesc:["Hottest First","החם קודם"],
  weightAsc:["Lightest First","הקל קודם"],
  standard:["Match Pairs","זוגות תואמים"], preview:["Memory Board","לוח זיכרון"],
  onePair:["Only One Pair","רק זוג אחד"], partners:["Partners","בני זוג"],
  triplets:["Triplets","שלישיות"], deathWrong:["Deadly Pairs","זוגות קטלניים"],
  matchCount:["Dot Pairs","זוגות נקודות"], matchSize:["Size Pairs","זוגות גודל"],
  speedPairs:["Speed Pairs","זוגות מהירים"],
  stopAt:["Perfect Stop","עצירה מושלמת"], holdRelease:["Hold and Release","החזק ושחרר"],
  needleZone:["Needle Zone","אזור המחט"], countdownZero:["Tap at Zero","לחץ באפס"],
  blinkStop:["Blinking Stop","עצירה מהבהבת"], doubleStop:["Double Stop","עצירה כפולה"],
  fastStop:["Fast Stop","עצירה מהירה"], slowStop:["Slow Stop","עצירה איטית"],
  reverseCount:["Backwards Clock","שעון הפוך"],
};

export function mapGameDef(map, level) {
  if (map < 2 || map > 10 || level < 1 || level > 10) return null;
  const theme = MAP_THEMES[map];
  const mi = map - 2; // 0..8
  if (level === 10) {
    return {
      map, level, kind: "boss", variant: "boss", theme, icon: "💀",
      nameEn: `${theme.en} BOSS`, nameHe: `בוס ${theme.he}`,
      howEn: map === 10
        ? "💀 THE IMPOSSIBLE BOSS: 5 brutal phases. One mistake = death!"
        : `💀 ${theme.en} BOSS: 3 brutal phases of this map's traps. One mistake = death!`,
      howHe: map === 10
        ? "💀 הבוס הבלתי אפשרי: 5 שלבים אכזריים. טעות אחת = מוות!"
        : `💀 בוס ${theme.he}: 3 שלבים אכזריים מהמלכודות של המפה הזאת. טעות אחת = מוות!`,
    };
  }
  const kind = MAP_KINDS[(level - 1 + mi) % 9];
  const variant = KIND_VARIANTS[kind][mi];
  let how;
  if (kind === "choice") how = CHOICE_HOW[variant];
  else if (kind === "order") how = ORDER_HOW[variant];
  else if (kind === "memory") how = MEMORY_HOW[variant];
  else if (kind === "pattern") how = PATTERN_HOW[variant];
  else if (kind === "sort") how = SORT_HOW[variant];
  else if (kind === "count") how = COUNT_HOW[variant].map((x) => x.replaceAll("{t}", theme.target).replaceAll("{b}", theme.bad));
  else if (kind === "reflex") how = REFLEX_HOW[variant].map((x) => x.replaceAll("{t}", theme.target).replaceAll("{b}", theme.bad));
  else if (kind === "pairs") how = PAIRS_HOW[variant];
  else how = TIMING_HOW[variant];
  return {
    map, level, kind, variant, theme, icon: KIND_ICON[kind],
    nameEn: `${theme.en} ${VARIANT_NAME[variant]?.[0] || KIND_NAME[kind][0]}`,
    nameHe: `${VARIANT_NAME[variant]?.[1] || KIND_NAME[kind][1]} ${theme.he}`,
    howEn: how[0], howHe: how[1],
  };
}
export const allMapGames = () => {
  const out = [];
  for (let m = 2; m <= 10; m++) for (let l = 1; l <= 10; l++) out.push(mapGameDef(m, l));
  return out;
};
// Difficulty: rises with map (2->10) and level (1->9); boss hardest.
// rounds/items grow, per-round time shrinks, but floors keep every
// task humanly possible (skill, not luck).
export function difficultyFor(map, level) {
  const m = Math.min(10, Math.max(2, map)) - 2; // 0..8
  const l = Math.min(9, Math.max(1, level)) - 1; // 0..8
  const d = m * 1.6 + l; // 0 .. 20.8
  return {
    d,
    rounds: Math.min(12, 4 + Math.floor(d / 2.2)),
    grid: Math.min(16, 6 + Math.floor(d / 2)),
    totalMs: Math.max(9000, 24000 - d * 650),
    perRoundMs: Math.max(1400, 3600 - d * 110),
    seqLen: Math.min(8, 3 + Math.floor(d / 3.5)),
    pairs: Math.min(6, 4 + Math.floor(d / 7)),
    timingTargetMs: 3000 + m * 700 + l * 150,
    timingTolMs: Math.max(60, 170 - d * 5),
  };
}
export function bossDifficulty(map) {
  const base = difficultyFor(map, 9);
  return { ...base, phases: map === 10 ? 5 : 3, perRoundMs: Math.max(1100, base.perRoundMs - 500), totalMs: Math.max(8000, base.totalMs - 4000) };
}
// Seconds a player legitimately needs for this slot. The twist
// (poison/heat/doom) clock must NEVER be shorter than this + buffer,
// or the level is impossible by construction (v56 fix: Map 10 L1
// target was 10.40s while the doom clock killed at 7.02s).
export function requiredSeconds(map, level) {
  if (map === 1) {
    // Classic traps: own timers/targets (see level components).
    return [7.5, 10, 14, 6, 12, 8, 16, 22, 21, 70][level - 1];
  }
  const def = mapGameDef(map, level);
  if (!def) return 30;
  if (def.kind === "boss") return map === 10 ? 75 : 55;
  const diff = difficultyFor(map, level);
  if (def.kind === "timing") return diff.timingTargetMs / 1000 + 4;
  if (def.kind === "memory") return diff.seqLen * 0.9 + 24;
  if (def.kind === "pairs") return 34;
  if (def.kind === "count") return 31;
  if (def.kind === "reflex") return (diff.rounds * Math.max(1300, diff.perRoundMs - 400)) / 1000 + 5;
  if (def.kind === "order" || def.kind === "sort") return (8 * Math.max(1700, diff.perRoundMs)) / 1000 + 5;
  return (diff.rounds * diff.perRoundMs) / 1000 + 5;
}
