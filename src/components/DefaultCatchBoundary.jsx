import { useEffect } from "react";
import { Link } from "@tanstack/react-router";

export function DefaultCatchBoundary({ error }) {
  useEffect(() => {
    // One-time auto-recovery: clear possibly-corrupt local game data (keep language + login), reload fresh.
    try {
      if (!sessionStorage.getItem("tt_recovered")) {
        sessionStorage.setItem("tt_recovered", "1");
        Object.keys(localStorage)
          .filter((k) => k.startsWith("imp10_") && !["imp10_lang","imp10_nickname","imp10_pending_reg","imp10_marketing_opt_in","imp10_registered_email"].includes(k))
          .forEach((k) => localStorage.removeItem(k));
        const u = new URL(window.location.href);
        u.searchParams.set("v", String(Date.now()));
        window.location.replace(u.toString());
      }
    } catch { /* ignore */ }
  }, []);
  return (
    <div className="mx-auto flex max-w-md flex-col items-center gap-4 px-4 py-20 text-center">
      <span className="animate-bounce-soft text-7xl">🦊💥</span>
      <h1 className="font-heading text-outline text-3xl font-extrabold text-white">Oops, a trap exploded!</h1>
      <p className="font-semibold text-white/85 text-outline-sm">
        Fixing it automatically… your cloud progress is saved.
      </p>
      {error?.message && <p className="max-w-full break-words text-xs text-white/50">{String(error.message).slice(0, 200)}</p>}
      <div className="flex gap-3">
        <button onClick={() => { window.location.href = window.location.pathname + "?v=" + Date.now(); }} className="btn-3d btn-green px-6 py-3 text-lg">↻ RELOAD</button>
        <Link to="/" className="btn-3d btn-blue px-6 py-3 text-lg">🏠 HOME</Link>
      </div>
    </div>
  );
}
