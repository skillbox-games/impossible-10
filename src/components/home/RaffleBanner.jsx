import { Link } from "@tanstack/react-router";
import { t4 } from "@/lib/i18n4";
import { useLang } from "@/lib/i18n";

// Announcement: at 50 registered players, crazy LIVE raffles for
// in-game prizes only (coins / gems / battle cards — no real money,
// no cash-out, stated on the banner itself in all 10 languages).
// No live player count is shown: the stats RPC is owner-only, so we
// never invent a number here.
export function RaffleBanner({ registered }) {
  const lang = useLang();
  return (
    <section
      role="status"
      aria-label={t4(lang, "raffle_title")}
      className="relative mx-auto mt-4 max-w-md overflow-hidden rounded-[28px] border-[3px] border-amber-300 p-4 text-center shadow-[0_8px_0_rgba(30,27,75,.55),0_18px_30px_rgba(0,0,0,.4)]"
      style={{ background: "linear-gradient(150deg,#7c2d12,#be185d 55%,#6d28d9)" }}
    >
      <p className="font-heading text-xl font-extrabold leading-tight text-white text-outline sm:text-2xl">
        {t4(lang, "raffle_title")}
      </p>
      <p className="mx-auto mt-1.5 max-w-sm text-sm font-black leading-snug text-white text-outline-sm">
        {t4(lang, "raffle_body")}
      </p>
      {registered ? (
        <p className="mt-3 inline-block rounded-full border-2 border-white/80 bg-black/35 px-4 py-2 text-sm font-black text-amber-200">
          {t4(lang, "raffle_ctaIn")}
        </p>
      ) : (
        <Link to="/register" className="btn-3d btn-gold mt-3 inline-flex px-5 py-2.5 text-base">
          {t4(lang, "raffle_cta")}
        </Link>
      )}
      <p className="mt-2.5 text-[11px] font-bold leading-snug text-white/90">
        {t4(lang, "raffle_note")}
      </p>
    </section>
  );
}

export default RaffleBanner;
