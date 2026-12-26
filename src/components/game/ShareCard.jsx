import { useEffect, useRef, useState } from "react";
import { Download, Share2 } from "lucide-react";
import { emojiGrid, resultShareText, shareResult } from "@/lib/share";
import { useLang } from "@/lib/i18n";
import { t3 } from "@/lib/i18n3";

function drawCard(canvas, { nickname, level, score, rank, streak, won }, lang) {
  const w = 1080;
  const h = 1350;
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d");
  if (!ctx) return;

  const bg = ctx.createLinearGradient(0, 0, w, h);
  bg.addColorStop(0, "#312e81");
  bg.addColorStop(0.55, "#7c3aed");
  bg.addColorStop(1, "#db2777");
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, w, h);

  const glow = ctx.createRadialGradient(w / 2, 260, 30, w / 2, 260, 560);
  glow.addColorStop(0, won ? "rgba(255,210,59,0.4)" : "rgba(0,255,190,0.32)");
  glow.addColorStop(1, "rgba(0,255,190,0)");
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, w, h);

  ctx.strokeStyle = "rgba(255,255,255,0.16)";
  ctx.lineWidth = 4;
  ctx.strokeRect(44, 44, w - 88, h - 88);

  ctx.textAlign = "center";
  ctx.fillStyle = "#00e58a";
  ctx.font = "700 34px 'Space Grotesk', sans-serif";
  ctx.fillText("TRAP TOWN 10", w / 2, 150);

  ctx.fillStyle = "rgba(255,255,255,0.45)";
  ctx.font = "500 24px 'Space Grotesk', sans-serif";
  ctx.fillText(t3(lang, "onlyOneBeat"), w / 2, 196);

  ctx.fillStyle = won ? "#ffd23b" : "#ffffff";
  ctx.font = "900 104px 'Archivo Black', Impact, sans-serif";
  ctx.fillText(won ? t3(lang, "theOnePercent") : t3(lang, "levelCap").replace("{n}", level), w / 2, 340);

  ctx.fillStyle = "#e840ff";
  ctx.font = "900 58px 'Archivo Black', Impact, sans-serif";
  ctx.fillText(String(score).toLocaleString("en-US"), w / 2, 420);
  ctx.fillStyle = "rgba(255,255,255,0.4)";
  ctx.font = "500 22px 'Space Grotesk', sans-serif";
  ctx.fillText(t3(lang, "points"), w / 2, 456);

  ctx.fillStyle = "#00e58a";
  ctx.font = "700 44px 'Archivo Black', Impact, sans-serif";
  ctx.fillText(String(rank).toUpperCase(), w / 2, 552);

  ctx.font = "500 40px 'Space Grotesk', sans-serif";
  ctx.fillText(emojiGrid(level, won), w / 2, 640);

  ctx.fillStyle = "rgba(255,255,255,0.75)";
  ctx.font = "500 30px 'Space Grotesk', sans-serif";
  ctx.fillText(nickname || t3(lang, "player"), w / 2, 712);
  ctx.fillStyle = "rgba(255,255,255,0.35)";
  ctx.font = "500 24px 'Space Grotesk', sans-serif";
  ctx.fillText(t3(lang, "bestStreakX").replace("{n}", streak), w / 2, 752);

  const boxY = 830;
  ctx.fillStyle = "rgba(255,255,255,0.05)";
  ctx.fillRect(120, boxY, w - 240, 250);
  ctx.strokeStyle = "rgba(255,255,255,0.12)";
  ctx.strokeRect(120, boxY, w - 240, 250);
  ctx.fillStyle = "#ffffff";
  ctx.font = "700 40px 'Archivo Black', Impact, sans-serif";
  ctx.fillText(won ? t3(lang, "beatImpossible") : t3(lang, "canYouBeat"), w / 2, boxY + 96);
  ctx.fillStyle = "rgba(255,255,255,0.5)";
  ctx.font = "500 26px 'Space Grotesk', sans-serif";
  ctx.fillText(t3(lang, "shareCardSub"), w / 2, boxY + 152);
  ctx.fillStyle = "#00e58a";
  ctx.font = "500 24px 'Space Grotesk', sans-serif";
  ctx.fillText("skillbox-games.github.io/trap-town-10", w / 2, boxY + 204);

  ctx.fillStyle = "rgba(255,255,255,0.25)";
  ctx.font = "500 20px 'Space Grotesk', sans-serif";
  ctx.fillText("TRAP TOWN 10", w / 2, h - 90);
}

export function ShareCard({ open, onClose, data }) {
  const lang = useLang();
  const canvasRef = useRef(null);
  const [note, setNote] = useState("");

  useEffect(() => {
    if (open && canvasRef.current) drawCard(canvasRef.current, data, lang);
  }, [open, data, lang]);

  if (!open) return null;

  const download = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const a = document.createElement("a");
    a.href = canvas.toDataURL("image/png");
    a.download = `traptown10-level-${data.level}.png`;
    a.click();
  };

  const share = async () => {
    // Prefer sharing the card IMAGE itself (WhatsApp/TikTok-ready) when
    // the device supports file sharing; text share is the fallback.
    const canvas = canvasRef.current;
    if (canvas && typeof navigator !== "undefined" && navigator.canShare) {
      try {
        const blob = await new Promise((resolve) => canvas.toBlob(resolve, "image/png"));
        if (blob) {
          const file = new File([blob], `traptown10-level-${data.level}.png`, { type: "image/png" });
          if (navigator.canShare({ files: [file] })) {
            await navigator.share({ files: [file], text: resultShareText(data) });
            return;
          }
        }
      } catch (err) {
        if (err?.name === "AbortError") return;
        // fall through to text share
      }
    }
    const res = await shareResult(resultShareText(data));
    if (res.method === "native") return;
    setNote(res.ok ? t3(lang, "copied") : t3(lang, "copyFailed"));
    window.setTimeout(() => setNote(""), 2000);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/85 px-4 py-6 backdrop-blur">
      <div className="max-h-full w-full max-w-sm overflow-y-auto rounded-3xl border border-white/12 bg-[#0b0817] p-4">
        <canvas ref={canvasRef} className="w-full rounded-2xl border border-white/10" />
        <div className="mt-3 grid gap-2">
          <button
            onClick={share}
            className="flex h-11 items-center justify-center gap-2 rounded-xl bg-emerald-400 text-sm font-bold uppercase tracking-wider text-[#0a0714] active:scale-95"
          >
            <Share2 className="h-4 w-4" /> {note || t3(lang, "shareResult")}
          </button>
          <button
            onClick={download}
            className="flex h-11 items-center justify-center gap-2 rounded-xl border border-white/15 bg-white/[0.06] text-sm font-bold uppercase tracking-wider text-white active:scale-95"
          >
            <Download className="h-4 w-4" /> {t3(lang, "downloadCard")}
          </button>
          <button onClick={onClose} className="h-11 min-w-11 px-3 text-sm font-bold text-white/80">
            {t3(lang, "close")}
          </button>
        </div>
      </div>
    </div>
  );
}

export default ShareCard;