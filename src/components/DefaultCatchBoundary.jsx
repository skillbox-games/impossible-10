import { useEffect, useState } from "react";
import { Link } from "@tanstack/react-router";
import { useLang } from "@/lib/i18n";
import { t4 } from "@/lib/i18n4";

export function DefaultCatchBoundary({ error }) {
  const lang = useLang();
  const [alreadyRetried] = useState(() => {
    try { return Boolean(sessionStorage.getItem("tt_recovered")); } catch { return false; }
  });
  useEffect(() => {
    // One-time auto-recovery: reload once WITHOUT deleting anything.
    // A render error is usually a transient bug, not corrupt data —
    // wiping localStorage here used to erase guest progress and the
    // anti-farm markers (device/referral/played challenges).
    try {
      if (!sessionStorage.getItem("tt_recovered")) {
        sessionStorage.setItem("tt_recovered", "1");
        const u = new URL(window.location.href);
        u.searchParams.set("v", String(Date.now()));
        window.location.replace(u.toString());
      }
    } catch { /* ignore */ }
  }, []);
  const clearLocalData = () => {
    // Manual last resort only, after the plain reload already failed.
    try {
      Object.keys(localStorage)
        .filter((k) => k.startsWith("imp10_") && !["imp10_lang", "imp10_nickname", "imp10_pending_reg", "imp10_marketing_opt_in", "imp10_registered_email"].includes(k))
        .forEach((k) => localStorage.removeItem(k));
    } catch { /* ignore */ }
    window.location.href = window.location.pathname + "?v=" + Date.now();
  };
  return (
    <main role="alert" className="mx-auto flex max-w-md flex-col items-center gap-4 px-4 py-20 text-center">
      <span aria-hidden="true" className="animate-bounce-soft text-7xl">🦊💥</span>
      <h1 className="font-heading text-outline text-3xl font-extrabold text-white">{t4(lang, "err_title")}</h1>
      <p className="font-semibold text-white/85 text-outline-sm">
        {t4(lang, "err_body")}
      </p>
      {error?.message && <p className="max-w-full break-words text-xs text-white/75">{String(error.message).slice(0, 200)}</p>}
      <div className="flex flex-wrap justify-center gap-3">
        <button onClick={() => { window.location.href = window.location.pathname + "?v=" + Date.now(); }} className="btn-3d btn-green px-6 py-3 text-lg">{t4(lang, "err_reload")}</button>
        <Link to="/" className="btn-3d btn-blue px-6 py-3 text-lg">{t4(lang, "err_home")}</Link>
      </div>
      {alreadyRetried && (
        <button onClick={clearLocalData} className="min-h-11 px-3 text-sm font-bold text-white/90 underline">
          {t4(lang, "err_clear")}
        </button>
      )}
    </main>
  );
}
