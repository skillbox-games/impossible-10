import { useEffect, useRef, useState } from "react";
import { Download, Share2 } from "lucide-react";
import { emojiGrid, resultShareText, shareResult } from "@/lib/share";

function drawCard(canvas, { nickname, level, score, rank, streak, won }) {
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
  ctx.fillText("IMPOSSIBLE 10", w / 2, 150);

  ctx.fillStyle = "rgba(255,255,255,0.45)";
  ctx.font = "500 24px 'Space Grotesk', sans-serif";
  ctx.fillText("ONLY 1% BEAT LEVEL 10", w / 2, 196);

  ctx.fillStyle = won ? "#ffd23b" : "#ffffff";
  ctx.font = "900 104px 'Archivo Black', Impact, sans-serif";
  ctx.fillText(won ? "THE 1%" : `LEVEL ${level}`, w / 2, 340);

  ctx.fillStyle = "#e840ff";
  ctx.font = "900 58px 'Archivo Black', Impact, sans-serif";
  ctx.fillText(String(score).toLocaleString("en-US"), w / 2, 420);
  ctx.fillStyle = "rgba(255,255,255,0.4)";
  ctx.font = "500 22px 'Space Grotesk', sans-serif";
  ctx.fillText("POINTS", w / 2, 456);

  ctx.fillStyle = "#00e58a";
  ctx.font = "700 44px 'Archivo Black', Impact, sans-serif";
  ctx.fillText(String(rank).toUpperCase(), w / 2, 552);

  ctx.font = "500 40px 'Space Grotesk', sans-serif";
  ctx.fillText(emojiGrid(level, won), w / 2, 640);

  ctx.fillStyle = "rgba(255,255,255,0.75)";
  ctx.font = "500 30px 'Space Grotesk', sans-serif";
  ctx.fillText(nickname, w / 2, 712);
  ctx.fillStyle = "rgba(255,255,255,0.35)";
  ctx.font = "500 24px 'Space Grotesk', sans-serif";
  ctx.fillText(`best streak ×${streak}`, w / 2, 752);

  const boxY = 830;
  ctx.fillStyle = "rgba(255,255,255,0.05)";
  ctx.fillRect(120, boxY, w - 240, 250);
  ctx.strokeStyle = "rgba(255,255,255,0.12)";
  ctx.strokeRect(120, boxY, w - 240, 250);
  ctx.fillStyle = "#ffffff";
  ctx.font = "700 40px 'Archivo Black', Impact, sans-serif";
  ctx.fillText(won ? "BEAT THE IMPOSSIBLE" : "CAN YOU BEAT IT?", w / 2, boxY + 96);
  ctx.fillStyle = "rgba(255,255,255,0.5)";
  ctx.font = "500 26px 'Space Grotesk', sans-serif";
  ctx.fillText("10 maps · tournaments vs real players · free", w / 2, boxY + 152);
  ctx.fillStyle = "#00e58a";
  ctx.font = "500 24px 'Space Grotesk', sans-serif";
  ctx.fillText("skillbox-games.github.io/impossible-10", w / 2, boxY + 204);

  ctx.fillStyle = "rgba(255,255,255,0.25)";
  ctx.font = "500 20px 'Space Grotesk', sans-serif";
  ctx.fillText("IMPOSSIBLE 10", w / 2, h - 90);
}

export function ShareCard({ open, onClose, data }) {
  const canvasRef = useRef(null);
  const [note, setNote] = useState("");

  useEffect(() => {
    if (open && canvasRef.current) drawCard(canvasRef.current, data);
  }, [open, data]);

  if (!open) return null;

  const download = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const a = document.createElement("a");
    a.href = canvas.toDataURL("image/png");
    a.download = `impossible10-level-${data.level}.png`;
    a.click();
  };

  const share = async () => {
    const res = await shareResult(resultShareText(data));
    if (res.method === "native") return;
    setNote(res.ok ? "Copied!" : "Copy failed");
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
            <Share2 className="h-4 w-4" /> {note || "Share result"}
          </button>
          <button
            onClick={download}
            className="flex h-11 items-center justify-center gap-2 rounded-xl border border-white/15 bg-white/[0.06] text-sm font-bold uppercase tracking-wider text-white active:scale-95"
          >
            <Download className="h-4 w-4" /> Download card
          </button>
          <button onClick={onClose} className="h-9 text-xs text-white/40">
            Close
          </button>
        </div>
      </div>
    </div>
  );
}

export default ShareCard;