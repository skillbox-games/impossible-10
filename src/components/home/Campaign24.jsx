import { useEffect, useState } from "react";
import { Link } from "@tanstack/react-router";
import { toast } from "sonner";
import confetti from "canvas-confetti";
import { useLang } from "@/lib/i18n";
import { useProfile } from "@/lib/ProfileContext";
import { motionOk } from "@/lib/a11y";

// 24h campaign (owner request 2026-12-28): register within the window ->
// mystery gift (coins+gems, once). If 10 players are registered by the
// deadline, a raffle for in-game prizes runs among window registrants.
// No live count is shown (stats RPC is owner-only) — never invent a number.
// Raffle prizes are distributed by the owner only, in-game only.
export const CAMPAIGN_END = Date.parse("2026-12-29T09:00:00+02:00");

const TXT = {
  he: {
    title: "🎁 24 שעות בלבד: מתנה מסתורית לנרשמים!",
    body: "הירשם עכשיו ופתח מתנה מסתורית 🎁 אם נגיע ל־10 נרשמים עד סוף החלון — הגרלה מטורפת על מטבעות, יהלומים וקלפים נדירים בין כל מי שנרשם בחלון!",
    left: (h, m, s) => `⏳ נשארו ${h}:${m}:${s}`,
    cta: "הירשם וקבל מתנה 🎁",
    open: "פתח את המתנה המסתורית 🎁",
    entered: "אתה בפנים! המתנה נפתחה ואתה בהגרלה אם נגיע ל־10 🎟️",
    got: (c, g) => `🎉 קיבלת ${c.toLocaleString()} מטבעות + ${g} יהלומים!`,
    note: "פרסים בתוך המשחק בלבד, בלי כסף אמיתי. ההגרלה רק אם נגיע ל־10 נרשמים בחלון.",
  },
  en: {
    title: "🎁 24 HOURS ONLY: Mystery gift for new players!",
    body: "Register now and open a mystery gift 🎁 If we reach 10 registered players by the deadline — a CRAZY raffle for coins, gems and rare cards among everyone who registered in the window!",
    left: (h, m, s) => `⏳ ${h}:${m}:${s} left`,
    cta: "Register & get the gift 🎁",
    open: "Open the mystery gift 🎁",
    entered: "You're in! Gift opened — you're in the raffle if we hit 10 🎟️",
    got: (c, g) => `🎉 You got ${c.toLocaleString()} coins + ${g} gems!`,
    note: "In-game prizes only, no real money. Raffle runs only if we reach 10 registered in the window.",
  },
};

export function Campaign24({ registered }) {
  const lang = useLang();
  const { profile, claimMysteryGift } = useProfile();
  const [now, setNow] = useState(Date.now());
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    const iv = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(iv);
  }, []);
  const remain = CAMPAIGN_END - now;
  if (remain <= 0) return null;
  const t = TXT[lang] || TXT.en;
  const pad = (n) => String(n).padStart(2, "0");
  const h = pad(Math.floor(remain / 3600000));
  const m = pad(Math.floor((remain % 3600000) / 60000));
  const s = pad(Math.floor((remain % 60000) / 1000));
  const claimed = !!profile?.mystery_gift_claimed;

  const open = async () => {
    setBusy(true);
    try {
      const r = await claimMysteryGift();
      if (r?.ok) {
        toast.success(t.got(r.coins, r.gems));
        if (motionOk()) confetti({ particleCount: 140, spread: 80, origin: { y: 0.6 } });
      }
    } finally { setBusy(false); }
  };

  return (
    <section role="status" aria-label={t.title}
      className="relative mx-auto mt-4 max-w-md overflow-hidden rounded-[28px] border-[3px] border-fuchsia-300 p-4 text-center shadow-[0_8px_0_rgba(30,27,75,.55),0_18px_30px_rgba(0,0,0,.4)]"
      style={{ background: "linear-gradient(150deg,#701a75,#be185d 55%,#b45309)" }}>
      <p className="font-heading text-xl font-extrabold leading-tight text-white text-outline sm:text-2xl">{t.title}</p>
      <p className="mx-auto mt-1.5 max-w-sm text-sm font-black leading-snug text-white text-outline-sm">{t.body}</p>
      <p className="mt-2 inline-block rounded-full bg-black/45 px-4 py-1 text-base font-black tabular-nums text-amber-200" dir="ltr">{t.left(h, m, s)}</p>
      <div className="mt-3">
        {claimed ? (
          <p className="inline-block rounded-full border-2 border-white/80 bg-black/35 px-4 py-2 text-sm font-black text-amber-200">{t.entered}</p>
        ) : registered ? (
          <button type="button" disabled={busy} onClick={open} className="btn-3d btn-gold px-5 py-2.5 text-base disabled:opacity-60">{t.open}</button>
        ) : (
          <Link to="/register" className="btn-3d btn-gold inline-flex px-5 py-2.5 text-base">{t.cta}</Link>
        )}
      </div>
      <p className="mt-2.5 text-[11px] font-bold leading-snug text-white/90">{t.note}</p>
    </section>
  );
}

export default Campaign24;
