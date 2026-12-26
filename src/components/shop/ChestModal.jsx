import { useState } from "react";
import { motionOk } from "@/lib/a11y";
import { CHEST_ODDS, CHEST_PRICE } from "@/lib/economy";
import { cn } from "@/lib/utils";
import confetti from "canvas-confetti";
import { playTone } from "@/lib/sound";
import { useProfile } from "@/lib/ProfileContext";
import { t, useLang } from "@/lib/i18n";

export function ChestModal({ open, onClose, onRoll, canAfford, price = CHEST_PRICE }) {
  const lang = useLang();
  const { profile } = useProfile();
  const tr = (key, fallback) => { const s = t(lang, key); return s === key ? fallback : s; };
  const [phase, setPhase] = useState("idle");
  const [result, setResult] = useState(null);

  if (!open) return null;

  const openChest = async () => {
    if (!canAfford || phase === "opening") return;
    setPhase("opening");
    const reward = await onRoll();
    playTone("pop", profile?.sound_on !== false);
    window.setTimeout(() => {
      setResult(reward);
      setPhase("done");
      playTone("coin", profile?.sound_on !== false);
      if (motionOk(profile)) confetti({ particleCount: 110, spread: 90, origin: { y: 0.45 }, colors: ["#f59e0b", "#ec4899", "#38bdf8", "#22c55e", "#a855f7"] });
    }, 1100);
  };

  const close = () => {
    setPhase("idle");
    setResult(null);
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 px-5 backdrop-blur-sm">
      <div className="max-h-[92dvh] w-full max-w-sm overflow-y-auto rounded-3xl border border-white/12 bg-[#0d0a1c] p-6 text-center shadow-2xl">
        {phase !== "done" ? (
          <>
            <p className="text-xs font-bold uppercase tracking-[0.3em] text-fuchsia-300/80">
              {t(lang, "shop_mysteryChest")}
            </p>
            <div className={cn("my-5 text-7xl", phase === "opening" ? "animate-chest" : "animate-float")}>
              🎁
            </div>
            <div className="grid gap-1.5 rounded-2xl border border-white/10 bg-white/[0.03] p-3">
              {CHEST_ODDS.map((o, i) => (
                <div key={o.label} className="flex items-center justify-between text-sm">
                  <span className={o.color}>{tr("chestOdds_" + i, o.label)}</span>
                  <span className="font-bold tabular-nums text-white/80">{o.chance}%</span>
                </div>
              ))}
            </div>
            <button
              onClick={openChest}
              disabled={!canAfford || phase === "opening"}
              className="mt-5 h-12 w-full rounded-xl bg-fuchsia-700 text-sm font-bold uppercase tracking-wider text-white transition-all active:scale-95 disabled:opacity-40"
            >
              {phase === "opening"
                ? t(lang, "shop_opening")
                : canAfford
                  ? t(lang, "shop_openPrice").replace("{price}", price)
                  : t(lang, "shop_notEnoughCoins")}
            </button>
            <button onClick={close} disabled={phase === "opening"} className="mt-3 min-h-11 px-3 text-sm font-bold text-white/90 underline-offset-4 hover:underline disabled:opacity-30">
              {t(lang, "closeBtn")}
            </button>
          </>
        ) : (
          <>
            <p className="text-xs font-bold uppercase tracking-[0.3em] text-emerald-300">
              {t(lang, "shop_youGot")}
            </p>
            <div className="animate-pop-in my-4 text-6xl">{result?.icon || "🎉"}</div>
            <p className="font-heading text-2xl text-white">{result?.title}</p>
            <p className="mt-1 text-sm font-semibold text-white/90">{result?.sub}</p>
            <button
              onClick={close}
              className="mt-6 h-12 w-full rounded-xl bg-emerald-400 text-sm font-bold uppercase tracking-wider text-[#0a0714] transition-all active:scale-95"
            >
              {t(lang, "shop_nice")}
            </button>
          </>
        )}
      </div>
    </div>
  );
}

export default ChestModal;