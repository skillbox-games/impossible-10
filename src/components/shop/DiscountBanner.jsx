import { useEffect, useState } from "react";
import { Timer } from "lucide-react";
import { DISCOUNT_PCT, discountRemaining, formatDiscountTimer, isDiscountActive } from "@/lib/discount";
import { cn } from "@/lib/utils";

/** Countdown for the 48-hour registration discount. */
export function DiscountBanner({ profile, className }) {
  const [now, setNow] = useState(null);

  useEffect(() => {
    setNow(Date.now());
    const t = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(t);
  }, []);

  if (!now || !isDiscountActive(profile, now)) return null;
  const left = discountRemaining(profile, now);

  return (
    <div
      className={cn(
        "flex items-center gap-2 rounded-xl border border-emerald-400/35 bg-emerald-400/[0.09] px-3 py-2",
        className,
      )}
    >
      <Timer className="h-4 w-4 shrink-0 text-emerald-300" />
      <p className="min-w-0 flex-1 text-[11px] font-bold uppercase tracking-wider text-emerald-200">
        {DISCOUNT_PCT}% off everything
      </p>
      <span className="shrink-0 font-mono text-xs tabular-nums text-emerald-300">
        {formatDiscountTimer(left)}
      </span>
    </div>
  );
}

export default DiscountBanner;