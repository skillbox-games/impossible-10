import { useEffect, useState } from "react";
import { todayKey } from "@/lib/gameLogic";
import { useLang } from "@/lib/i18n";
import { t4 } from "@/lib/i18n4";
import { dailyShareText, shareResult } from "@/lib/share";
import { toast } from "sonner";
import { t3 } from "@/lib/i18n3";

// Daily Challenge: the same seeded 10 traps for every player today.
// First finished run of the day pays +100 coins (recordRun); retries are
// free and only improve today's best, shown here with a reset countdown.
export function DailyChallengeCard({ profile, onPlay }) {
  const lang = useLang();
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const id = window.setInterval(() => setNow(Date.now()), 60000);
    return () => window.clearInterval(id);
  }, []);

  const today = todayKey();
  const claimed = profile?.daily_run_date === today;
  const hasBest = profile?.daily_best_date === today && (profile?.daily_best_score || 0) > 0;
  const midnight = new Date(now);
  midnight.setHours(24, 0, 0, 0);
  const leftMs = Math.max(0, midnight.getTime() - now);
  const h = Math.floor(leftMs / 3600000);
  const m = Math.floor((leftMs % 3600000) / 60000);

  return (
    <section
      className="overflow-hidden rounded-[24px] border-[3px] border-white p-4 text-center shadow-[0_7px_0_rgba(0,0,0,.35)]"
      style={{ background: "linear-gradient(160deg,#d97706,#be185d 60%,#7c3aed)" }}
      aria-label={t4(lang, "dc_title")}
    >
      <p className="font-heading text-2xl font-extrabold text-white text-outline">
        🔥 {t4(lang, "dc_title")}
      </p>
      <p className="mx-auto mt-1 max-w-xs text-sm font-bold leading-snug text-white/95 text-outline-sm">
        {t4(lang, "dc_desc")}
      </p>
      <p className="mt-2 inline-block rounded-full border-2 border-white bg-black/30 px-3 py-1 text-sm font-black text-white">
        {claimed ? t4(lang, "dc_done") : t4(lang, "dc_reward")}
      </p>
      {hasBest && (
        <p className="mt-2 text-sm font-black text-white text-outline-sm">
          ⭐ {t4(lang, "dc_bestToday", {
            n: Number(profile.daily_best_score || 0).toLocaleString("en-US"),
            l: profile.daily_best_level || 0,
          })}
        </p>
      )}
      <button onClick={onPlay} className="btn-3d btn-green mx-auto mt-3 flex h-14 w-full max-w-xs items-center justify-center text-xl">
        {claimed ? t4(lang, "dc_again") : t4(lang, "dc_play")}
      </button>
      {hasBest && (
        <button
          onClick={async () => {
            const res = await shareResult(dailyShareText({
              dateKey: today, level: profile.daily_best_level || 0,
              score: profile.daily_best_score || 0, won: Boolean(profile.daily_best_won), nickname: profile.nickname, lang,
            }));
            if (res.method === "copy") toast.success(t3(lang, "copied"));
          }}
          className="btn-3d btn-purple mx-auto mt-2.5 flex h-11 w-full max-w-xs items-center justify-center text-base">
          {t4(lang, "dc_share")}
        </button>
      )}
      <p className="mt-2 text-xs font-bold text-white/85 text-outline-sm">
        ⏳ {t4(lang, "dc_resetsIn", { h, m })}
      </p>
    </section>
  );
}

export default DailyChallengeCard;
