import { useEffect, useState } from "react";
import { useLang } from "@/lib/i18n";
import { useProfile } from "@/lib/ProfileContext";

const KEY = "imp10_tour_done";
const S = {
  en:["Nice first run! 🦊 Here is how to earn even more in TRAP TOWN 10.","▶ Tap PLAY, beat the traps, earn 🪙 coins & 🏆 trophies. Equip up to 3 🎴 cards — they help you automatically.","🎁 Daily rewards, 🏆 tournaments, ⚔️ 1v1 and 👥 friend invites earn you even more. Free forever!","Next","Skip","Let's play! 🎮"],
  he:["ריצה ראשונה יפה! 🦊 ככה מרוויחים עוד יותר ב־TRAP TOWN 10.","▶ לחץ שחק, נצח את המלכודות והרווח מטבעות 🪙 וגביעים 🏆. צייד עד 3 קלפים 🎴 — הם עוזרים אוטומטית.","🎁 פרסים יומיים, 🏆 טורנירים, ⚔️ קרבות 1v1 והזמנת חברים 👥 מרוויחים עוד יותר. חינם לתמיד!","הבא","דלג","יאללה לשחק! 🎮"],
  ar:["جولة أولى رائعة! 🦊 هكذا تربح أكثر في TRAP TOWN 10.","▶ اضغط العب، اهزم الفخاخ واربح عملات 🪙 وكؤوسًا 🏆. جهّز حتى 3 بطاقات 🎴 — تساعدك تلقائيًا.","🎁 مكافآت يومية و🏆 بطولات و⚔️ 1 ضد 1 ودعوة أصدقاء 👥 تربحك أكثر. مجانًا دائمًا!","التالي","تخطي","هيا نلعب! 🎮"],
  ru:["Отличный первый забег! 🦊 Вот как зарабатывать ещё больше в TRAP TOWN 10.","▶ Нажми ИГРАТЬ, пройди ловушки, зарабатывай монеты 🪙 и кубки 🏆. Надень до 3 карт 🎴 — они помогают автоматически.","🎁 Ежедневные награды, 🏆 турниры, ⚔️ 1v1 и приглашения друзей 👥 дают ещё больше. Бесплатно навсегда!","Далее","Пропустить","Играть! 🎮"],
  es:["¡Buena primera partida! 🦊 Así ganas aún más en TRAP TOWN 10.","▶ Toca JUGAR, supera las trampas y gana monedas 🪙 y trofeos 🏆. Equipa hasta 3 cartas 🎴: ayudan automáticamente.","🎁 Recompensas diarias, 🏆 torneos, ⚔️ 1v1 e invitar amigos 👥 te dan aún más. ¡Gratis para siempre!","Siguiente","Saltar","¡A jugar! 🎮"],
  pt:["Boa primeira partida! 🦊 Veja como ganhar ainda mais no TRAP TOWN 10.","▶ Toque em JOGAR, vença as armadilhas e ganhe moedas 🪙 e troféus 🏆. Equipe até 3 cartas 🎴 — elas ajudam automaticamente.","🎁 Recompensas diárias, 🏆 torneios, ⚔️ 1v1 e convidar amigos 👥 rendem ainda mais. Grátis para sempre!","Próximo","Pular","Vamos jogar! 🎮"],
  fr:["Belle première partie ! 🦊 Voici comment gagner encore plus dans TRAP TOWN 10.","▶ Touche JOUER, bats les pièges et gagne des pièces 🪙 et des trophées 🏆. Équipe jusqu'à 3 cartes 🎴 — elles aident automatiquement.","🎁 Récompenses quotidiennes, 🏆 tournois, ⚔️ 1v1 et invitations d'amis 👥 rapportent encore plus. Gratuit pour toujours !","Suivant","Passer","Jouons ! 🎮"],
  de:["Starker erster Lauf! 🦊 So verdienst du in TRAP TOWN 10 noch mehr.","▶ Tippe auf SPIELEN, schaffe die Fallen und verdiene Münzen 🪙 und Pokale 🏆. Rüste bis zu 3 Karten 🎴 aus — sie helfen automatisch.","🎁 Tägliche Belohnungen, 🏆 Turniere, ⚔️ 1v1 und Freunde einladen 👥 bringen noch mehr. Für immer gratis!","Weiter","Überspringen","Los geht's! 🎮"],
  hi:["बढ़िया पहला रन! 🦊 TRAP TOWN 10 में और ज़्यादा ऐसे कमाओ।","▶ खेलो दबाओ, जाल जीतो और सिक्के 🪙 व ट्रॉफ़ी 🏆 कमाओ। 3 तक कार्ड 🎴 लगाओ — वे अपने आप मदद करते हैं।","🎁 रोज़ के इनाम, 🏆 टूर्नामेंट, ⚔️ 1v1 और दोस्तों को बुलाना 👥 और भी दिलाता है। हमेशा मुफ़्त!","आगे","छोड़ो","चलो खेलें! 🎮"],
  tr:["Güzel ilk koşu! 🦊 TRAP TOWN 10'da daha çok böyle kazanırsın.","▶ OYNA'ya dokun, tuzakları geç, para 🪙 ve kupa 🏆 kazan. 3 karta kadar 🎴 kuşan — otomatik yardım ederler.","🎁 Günlük ödüller, 🏆 turnuvalar, ⚔️ 1v1 ve arkadaş daveti 👥 daha da kazandırır. Sonsuza dek ücretsiz!","İleri","Geç","Hadi oynayalım! 🎮"],
};
const EMOJI = ["🦊","▶️","🎁"];

export function OnboardingTour() {
  const lang = useLang();
  const { profile } = useProfile();
  const [step, setStep] = useState(-1);
  // Drip-feed: never stack this over the language picker / welcome gate
  // before the first run. It appears once, back on home after the first
  // finished run, when cards/daily/tournaments actually mean something.
  const gamesPlayed = profile?.games_played || 0;
  useEffect(() => {
    try {
      if (gamesPlayed >= 1 && !localStorage.getItem(KEY) && localStorage.getItem("imp10_lang")) {
        const t = setTimeout(() => setStep(0), 600);
        return () => clearTimeout(t);
      }
    } catch { /* ignore */ }
  }, [lang, gamesPlayed]);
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
  const last = step === EMOJI.length - 1;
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
          {last ? s[5] : s[3]}
        </button>
        <button onClick={done} className="mt-3 text-base font-bold text-indigo-900/80 underline">{s[4]}</button>
      </div>
    </div>
  );
}
export default OnboardingTour;
