import { useEffect, useState } from "react";
import { useLang } from "@/lib/i18n";

const KEY = "imp10_tour_done";
const S = {
  en:["Welcome to TRAP TOWN 10! 🦊","▶ PLAY: 10 traps, 3 hearts. Beat level 10 to open the next map — 10 maps!","🎴 CARDS: collect battle cards, equip 3. Rarer = stronger!","🎡 WHEEL: free spin every day. Win coins, gems, hearts and skins!","🏆 TOURNAMENT & 1v1: battle real players, win the coin pot!","👥 TEAM: join a group, donate coins, invite friends for up to 10,000 🪙","🛍️ SHOP: packs, skins and power-ups. Coins are earned by playing!","📧 Register free: progress saved in the cloud on any device + tournament + 10% off!","Next","Skip tour","Let's play! 🎮"],
  he:["ברוכים הבאים ל־TRAP TOWN 10! 🦊","▶ שחק: 10 מלכודות, 3 לבבות. נצח את שלב 10 כדי לפתוח את המפה הבאה — 10 מפות!","🎴 קלפים: אסוף קלפי קרב וצייד 3. נדיר יותר = חזק יותר!","🎡 גלגל: סיבוב חינם כל יום. זכה במטבעות, יהלומים, לבבות וסקינים!","🏆 טורניר ו־1v1: הילחם בשחקנים אמיתיים וזכה בקופת המטבעות!","👥 קבוצה: הצטרף לקבוצה, תרום מטבעות והזמן חברים עד 10,000 🪙","🛍️ חנות: חבילות, סקינים וכוחות. מטבעות מרוויחים במשחק!","📧 הירשם חינם: ההתקדמות נשמרת בענן בכל מכשיר + טורניר + 10% הנחה!","הבא","דלג על הסיור","יאללה לשחק! 🎮"],
  ar:["مرحبًا بك في TRAP TOWN 10! 🦊","▶ العب: 10 فخاخ و3 قلوب. اهزم المستوى 10 لفتح الخريطة التالية — 10 خرائط!","🎴 البطاقات: اجمع بطاقات القتال وجهّز 3. الأندر = الأقوى!","🎡 العجلة: دورة مجانية كل يوم. اربح عملات وجواهر وقلوب ومظاهر!","🏆 البطولة و1 ضد 1: قاتل لاعبين حقيقيين واربح العملات!","👥 الفريق: انضم لمجموعة وتبرع وادعُ أصدقاء حتى 10,000 🪙","🛍️ المتجر: حزم ومظاهر وقوى. العملات تُكسب باللعب!","📧 سجّل مجانًا: تقدمك محفوظ في السحابة + بطولة + خصم 10٪!","التالي","تخطي الجولة","هيا نلعب! 🎮"],
  ru:["Добро пожаловать в TRAP TOWN 10! 🦊","▶ ИГРАТЬ: 10 ловушек, 3 сердца. Пройди уровень 10 — откроется следующая карта, всего 10!","🎴 КАРТЫ: собирай карты боя, надень 3. Реже = сильнее!","🎡 КОЛЕСО: бесплатный спин каждый день. Монеты, кристаллы, сердца и скины!","🏆 ТУРНИР и 1v1: сражайся с реальными игроками за монеты!","👥 КОМАНДА: вступай в группу, дари монеты, зови друзей до 10 000 🪙","🛍️ МАГАЗИН: паки, скины и усиления. Монеты зарабатывают игрой!","📧 Регистрация бесплатна: прогресс в облаке + турнир + скидка 10%!","Далее","Пропустить","Играть! 🎮"],
  es:["¡Bienvenido a TRAP TOWN 10! 🦊","▶ JUGAR: 10 trampas, 3 corazones. Supera el nivel 10 y abre el siguiente mapa: ¡10 mapas!","🎴 CARTAS: colecciona cartas y equipa 3. ¡Más rara = más fuerte!","🎡 RULETA: giro gratis cada día. ¡Monedas, gemas, corazones y skins!","🏆 TORNEO y 1v1: lucha contra jugadores reales por el bote!","👥 EQUIPO: únete a un grupo, dona e invita hasta 10.000 🪙","🛍️ TIENDA: sobres, skins y poderes. ¡Las monedas se ganan jugando!","📧 Regístrate gratis: progreso en la nube + torneo + 10% dto.!","Siguiente","Saltar tour","¡A jugar! 🎮"],
  pt:["Bem-vindo ao TRAP TOWN 10! 🦊","▶ JOGAR: 10 armadilhas, 3 corações. Vença o nível 10 e abra o próximo mapa — 10 mapas!","🎴 CARTAS: colecione e equipe 3. Mais rara = mais forte!","🎡 ROLETA: giro grátis todo dia. Moedas, gemas, corações e skins!","🏆 TORNEIO e 1v1: lute contra jogadores reais pelo prêmio!","👥 EQUIPE: entre num grupo, doe e convide até 10.000 🪙","🛍️ LOJA: pacotes, skins e poderes. Moedas se ganham jogando!","📧 Cadastre-se grátis: progresso na nuvem + torneio + 10% off!","Próximo","Pular tour","Vamos jogar! 🎮"],
  fr:["Bienvenue dans TRAP TOWN 10 ! 🦊","▶ JOUER : 10 pièges, 3 cœurs. Bats le niveau 10 pour ouvrir la carte suivante — 10 cartes !","🎴 CARTES : collectionne et équipe 3 cartes. Plus rare = plus fort !","🎡 ROUE : tour gratuit chaque jour. Pièces, gemmes, cœurs et skins !","🏆 TOURNOI et 1v1 : affronte de vrais joueurs pour la cagnotte !","👥 ÉQUIPE : rejoins un groupe, donne et invite jusqu'à 10 000 🪙","🛍️ BOUTIQUE : paquets, skins et pouvoirs. Les pièces se gagnent en jouant !","📧 Inscription gratuite : progression cloud + tournoi + -10 % !","Suivant","Passer","Jouons ! 🎮"],
  de:["Willkommen bei TRAP TOWN 10! 🦊","▶ SPIELEN: 10 Fallen, 3 Herzen. Schaffe Level 10 und öffne die nächste Karte — 10 Karten!","🎴 KARTEN: sammle Kampfkarten, rüste 3 aus. Seltener = stärker!","🎡 RAD: jeden Tag gratis drehen. Münzen, Edelsteine, Herzen und Skins!","🏆 TURNIER & 1v1: kämpfe gegen echte Spieler um den Topf!","👥 TEAM: Gruppe beitreten, spenden, Freunde einladen bis 10.000 🪙","🛍️ SHOP: Packs, Skins und Power-ups. Münzen verdient man im Spiel!","📧 Gratis registrieren: Fortschritt in der Cloud + Turnier + 10% Rabatt!","Weiter","Tour überspringen","Los geht's! 🎮"],
  hi:["TRAP TOWN 10 में स्वागत है! 🦊","▶ खेलो: 10 जाल, 3 दिल। लेवल 10 जीतो और अगला मैप खोलो — 10 मैप!","🎴 कार्ड: बैटल कार्ड इकट्ठा करो, 3 लगाओ। दुर्लभ = मज़बूत!","🎡 पहिया: हर दिन मुफ़्त स्पिन। सिक्के, रत्न, दिल और स्किन जीतो!","🏆 टूर्नामेंट और 1v1: असली खिलाड़ियों से लड़ो, सिक्के जीतो!","👥 टीम: ग्रुप जॉइन करो, दान करो, दोस्तों को बुलाओ 10,000 🪙 तक","🛍️ दुकान: पैक, स्किन और पावर। सिक्के खेलकर मिलते हैं!","📧 मुफ़्त रजिस्टर: प्रगति क्लाउड में + टूर्नामेंट + 10% छूट!","आगे","टूर छोड़ो","चलो खेलें! 🎮"],
  tr:["TRAP TOWN 10'a hoş geldin! 🦊","▶ OYNA: 10 tuzak, 3 kalp. 10. seviyeyi geç, sonraki haritayı aç — 10 harita!","🎴 KARTLAR: savaş kartları topla, 3 kuşan. Nadir = güçlü!","🎡 ÇARK: her gün ücretsiz çevir. Para, elmas, kalp ve skin kazan!","🏆 TURNUVA ve 1v1: gerçek oyuncularla savaş, kasayı kazan!","👥 TAKIM: gruba katıl, bağış yap, arkadaş davet et 10.000 🪙'ye kadar","🛍️ MAĞAZA: paketler, görünümler, güçler. Para oynayarak kazanılır!","📧 Ücretsiz kaydol: ilerleme bulutta + turnuva + %10 indirim!","İleri","Turu geç","Hadi oynayalım! 🎮"],
};
const EMOJI = ["🦊","▶️","🎴","🎡","🏆","👥","🛍️","📧"];

export function OnboardingTour() {
  const lang = useLang();
  const [step, setStep] = useState(-1);
  useEffect(() => {
    try {
      if (!localStorage.getItem(KEY) && localStorage.getItem("imp10_lang")) {
        const t = setTimeout(() => setStep(0), 600);
        return () => clearTimeout(t);
      }
    } catch { /* ignore */ }
  }, [lang]);
  useEffect(() => {
    if (step < 0) return undefined;
    const onKey = (e) => {
      if (e.key !== "Escape") return;
      try { localStorage.setItem(KEY, "1"); } catch { /* ignore */ }
      setStep(-1);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [step]);
  if (step < 0) return null;
  const s = S[lang] || S.en;
  const done = () => { try { localStorage.setItem(KEY, "1"); } catch { /* ignore */ } setStep(-1); };
  const last = step === 7;
  return (
    <div className="fixed inset-0 z-[90] grid place-items-center bg-black/70 p-4" role="dialog" aria-modal="true" aria-label={s[0]}>
      <div className="panel-cartoon w-full max-w-sm p-6 text-center">
        <p className="animate-mascot text-7xl">{EMOJI[step]}</p>
        <p className="font-heading mt-3 text-xl font-extrabold leading-snug text-indigo-950">{s[step]}</p>
        <div className="mt-4 flex justify-center gap-1.5" dir="ltr">
          {EMOJI.map((_, i) => (
            <span key={i} className={`h-2.5 rounded-full transition-all ${i === step ? "w-7 bg-pink-500" : "w-2.5 bg-indigo-200"}`} />
          ))}
        </div>
        <button onClick={() => (last ? done() : setStep(step + 1))} className="btn-3d btn-green mt-5 h-14 w-full text-2xl">
          {last ? s[10] : s[8]}
        </button>
        <button onClick={done} className="mt-3 text-base font-bold text-indigo-900/60 underline">{s[9]}</button>
      </div>
    </div>
  );
}
export default OnboardingTour;
