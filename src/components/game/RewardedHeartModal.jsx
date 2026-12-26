import { useEffect, useRef, useState } from "react";
import { Play, X } from "lucide-react";
import { REWARDED_VIDEO_SECONDS } from "@/lib/rewardedAds";
import { cn } from "@/lib/utils";
import { useLang } from "@/lib/i18n";
import { t3 } from "@/lib/i18n3";

const SLIDE_EMOJIS = ["💀", "⚔️", "🛍", "🤖"];

export function RewardedHeartModal({ open, onClose, onComplete, remaining, rewardLabel = "+1 ❤️" }) {
  const lang = useLang();
  const [left, setLeft] = useState(REWARDED_VIDEO_SECONDS);
  const [phase, setPhase] = useState("playing");
  const [slide, setSlide] = useState(0);
  const claimedRef = useRef(false);

  useEffect(() => {
    if (!open) return;
    setLeft(REWARDED_VIDEO_SECONDS);
    setPhase("playing");
    setSlide(0);
    claimedRef.current = false;
  }, [open]);

  useEffect(() => {
    if (!open || phase !== "playing") return;
    const t = window.setInterval(() => setLeft((l) => Math.max(0, l - 1)), 1000);
    return () => window.clearInterval(t);
  }, [open, phase]);

  useEffect(() => {
    if (!open || phase !== "playing") return;
    const t = window.setInterval(() => setSlide((s) => (s + 1) % SLIDE_EMOJIS.length), 4000);
    return () => window.clearInterval(t);
  }, [open, phase]);

  useEffect(() => {
    if (!open || phase !== "playing" || left > 0 || claimedRef.current) return;
    claimedRef.current = true;
    setPhase("claiming");
    (async () => {
      const ok = await onComplete();
      setPhase(ok ? "done" : "error");
    })();
  }, [left, open, phase, onComplete]);

  if (!open) return null;

  const total = REWARDED_VIDEO_SECONDS;
  const pct = ((total - left) / total) * 100;
  const current = { emoji: SLIDE_EMOJIS[slide], title: t3(lang, `slide${slide}Title`), line: t3(lang, `slide${slide}Line`) };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/85 px-4 py-6 backdrop-blur">
      <div className="max-h-[92dvh] w-full max-w-sm overflow-y-auto rounded-3xl border border-white/12 bg-[#0b0817]">
        <div className="flex items-center justify-between border-b border-white/10 px-4 py-2.5">
          <span className="rounded bg-amber-400/20 px-1.5 py-0.5 text-sm font-bold uppercase tracking-widest text-amber-300">
            {t3(lang, "ad")}
          </span>
          <span className="text-xs font-bold uppercase tracking-wider text-white/70">
            {rewardLabel} · {t3(lang, "leftToday").replace("{n}", remaining)}
          </span>
          {phase === "playing" && (
            <button onClick={onClose} aria-label={t3(lang, "close")} className="rounded-full bg-white/10 p-1.5 text-white"><X className="h-4 w-4" /></button>
          )}
        </div>

        {phase === "playing" || phase === "claiming" ? (
          <>
            <div className="relative flex h-72 flex-col items-center justify-center overflow-hidden px-6 text-center">
              <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_center,rgba(232,64,255,0.28),transparent_70%)]" />
              <div className="starfield" aria-hidden="true" />
              <div key={slide} className="animate-pop-in relative">
                <div className="animate-float text-6xl">{current.emoji}</div>
                <p className="font-heading mt-4 text-2xl leading-tight text-white">{current.title}</p>
                <p className="mt-2 text-sm text-white/75">{current.line}</p>
              </div>
              <div className="relative mt-6 flex gap-1.5">
                {SLIDE_EMOJIS.map((_, i) => (
                  <span
                    key={i}
                    className={cn(
                      "h-1 w-6 rounded-full transition-colors",
                      i === slide ? "bg-emerald-400" : "bg-white/15",
                    )}
                  />
                ))}
              </div>
              <div className="relative mt-5 h-1 w-32 overflow-hidden rounded-full bg-white/10">
                <div
                  className="h-full rounded-full bg-gradient-to-r from-emerald-400 to-cyan-300 transition-[width] duration-500"
                  style={{ width: `${((slide + 1) / SLIDE_EMOJIS.length) * 100}%` }}
                />
              </div>
            </div>

            <div className="border-t border-white/10 px-4 py-3">
              <div className="flex items-center justify-between text-xs font-bold uppercase tracking-wider text-white/70">
                <span className="flex items-center gap-1">
                  <Play className="h-3 w-3" /> {t3(lang, "promoPlaying")}
                </span>
                <span className="tabular-nums">{left}s</span>
              </div>
              <div className="mt-2 h-2 overflow-hidden rounded-full bg-white/10">
                <div
                  className="h-full rounded-full bg-emerald-400 transition-[width] duration-1000 ease-linear"
                  style={{ width: `${pct}%` }}
                />
              </div>
              <p className="mt-2 text-center text-xs text-white/70">
                {t3(lang, "cantSkip")}
              </p>
            </div>
          </>
        ) : phase === "done" ? (
          <div className="px-6 py-10 text-center">
            <div className="animate-pop-in text-6xl">❤️</div>
            <p className="font-heading mt-4 text-2xl text-white">{t3(lang, "rewardAdded").replace("{x}", rewardLabel)}</p>
            <p className="mt-1 text-sm text-white/75">
              {t3(lang, "moreToday").replace("{n}", remaining)}
            </p>
            <button
              onClick={onClose}
              className="mt-6 h-11 w-full rounded-xl bg-emerald-400 text-sm font-bold uppercase tracking-wider text-[#0a0714] active:scale-95"
            >
              {t3(lang, "nice")}
            </button>
          </div>
        ) : (
          <div className="px-6 py-10 text-center">
            <div className="text-5xl">😐</div>
            <p className="font-heading mt-4 text-xl text-white">{t3(lang, "noHeart")}</p>
            <p className="mt-1 text-sm text-white/75">
              {t3(lang, "hitLimit")}
            </p>
            <button
              onClick={onClose}
              className="mt-6 flex h-11 w-full items-center justify-center gap-1.5 rounded-xl border border-white/15 bg-white/[0.06] text-sm font-bold uppercase tracking-wider text-white active:scale-95"
            >
              <X className="h-4 w-4" /> {t3(lang, "close")}
            </button>
          </div>
        )}

        <p className="border-t border-white/10 px-4 py-2 text-center text-sm text-white/75">
          {t3(lang, "adPromoNote")}
        </p>
      </div>
    </div>
  );
}

export default RewardedHeartModal;