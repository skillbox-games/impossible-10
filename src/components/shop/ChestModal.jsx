import { useState } from "react";
import { CHEST_ODDS, CHEST_PRICE } from "@/lib/economy";
import { cn } from "@/lib/utils";

export function ChestModal({ open, onClose, onRoll, canAfford }) {
  const [phase, setPhase] = useState("idle");
  const [result, setResult] = useState(null);

  if (!open) return null;

  const openChest = async () => {
    if (!canAfford || phase === "opening") return;
    setPhase("opening");
    const reward = await onRoll();
    window.setTimeout(() => {
      setResult(reward);
      setPhase("done");
    }, 1100);
  };

  const close = () => {
    setPhase("idle");
    setResult(null);
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 px-5 backdrop-blur-sm">
      <div className="w-full max-w-sm rounded-3xl border border-white/12 bg-[#0d0a1c] p-6 text-center shadow-2xl">
        {phase !== "done" ? (
          <>
            <p className="text-[10px] font-bold uppercase tracking-[0.3em] text-fuchsia-300/80">
              Mystery Chest
            </p>
            <div className={cn("my-5 text-7xl", phase === "opening" ? "animate-chest" : "animate-float")}>
              🎁
            </div>
            <div className="grid gap-1.5 rounded-2xl border border-white/10 bg-white/[0.03] p-3">
              {CHEST_ODDS.map((o) => (
                <div key={o.label} className="flex items-center justify-between text-[11px]">
                  <span className={o.color}>{o.label}</span>
                  <span className="font-bold tabular-nums text-white/60">{o.chance}%</span>
                </div>
              ))}
            </div>
            <button
              onClick={openChest}
              disabled={!canAfford || phase === "opening"}
              className="mt-5 h-12 w-full rounded-xl bg-fuchsia-500 text-sm font-bold uppercase tracking-wider text-white transition-all active:scale-95 disabled:opacity-40"
            >
              {phase === "opening"
                ? "Opening…"
                : canAfford
                  ? `Open · ${CHEST_PRICE} 🪙`
                  : "Not enough coins"}
            </button>
            <button onClick={close} className="mt-3 text-xs text-white/40 underline-offset-4 hover:underline">
              Close
            </button>
          </>
        ) : (
          <>
            <p className="text-[10px] font-bold uppercase tracking-[0.3em] text-emerald-300">
              You got
            </p>
            <div className="animate-pop-in my-4 text-6xl">{result?.icon || "🎉"}</div>
            <p className="font-heading text-2xl text-white">{result?.title}</p>
            <p className="mt-1 text-sm text-white/50">{result?.sub}</p>
            <button
              onClick={close}
              className="mt-6 h-12 w-full rounded-xl bg-emerald-400 text-sm font-bold uppercase tracking-wider text-[#0a0714] transition-all active:scale-95"
            >
              Nice
            </button>
          </>
        )}
      </div>
    </div>
  );
}

export default ChestModal;