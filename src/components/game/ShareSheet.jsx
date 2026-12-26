import { useEffect, useState } from "react";
import { toast } from "sonner";
import { GAME_URL, shareLinks, shareResult } from "@/lib/share";
import { copyToClipboard } from "@/lib/gameLogic";
import { useLang } from "@/lib/i18n";

const L = {
  en:["Share with a friend 📤","Share…","Copy link","Link copied!","Close"],
  he:["שתף עם חבר 📤","שתף…","העתק קישור","הקישור הועתק!","סגור"],
  ar:["شارك مع صديق 📤","مشاركة…","نسخ الرابط","تم نسخ الرابط!","إغلاق"],
  ru:["Поделиться с другом 📤","Поделиться…","Копировать ссылку","Ссылка скопирована!","Закрыть"],
  es:["Comparte con un amigo 📤","Compartir…","Copiar enlace","¡Enlace copiado!","Cerrar"],
  pt:["Compartilhe com um amigo 📤","Compartilhar…","Copiar link","Link copiado!","Fechar"],
  fr:["Partage avec un ami 📤","Partager…","Copier le lien","Lien copié !","Fermer"],
  de:["Mit Freund teilen 📤","Teilen…","Link kopieren","Link kopiert!","Schließen"],
  hi:["दोस्त के साथ साझा करो 📤","साझा करो…","लिंक कॉपी करो","लिंक कॉपी हुआ!","बंद करो"],
  tr:["Arkadaşınla paylaş 📤","Paylaş…","Bağlantıyı kopyala","Bağlantı kopyalandı!","Kapat"],
};

/** Share sheet: native share first, then WhatsApp/Telegram/X/Facebook/SMS/Email + copy. */
export function ShareSheet({ open, onClose, text, url = GAME_URL }) {
  const lang = useLang();
  const [busy, setBusy] = useState(false);
  const [copied, setCopied] = useState(false);
  useEffect(() => {
    if (!open) return undefined;
    const onKey = (e) => { if (e.key === "Escape") onClose?.(); };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);
  if (!open) return null;
  const s = L[lang] || L.en;
  const native = async () => {
    setBusy(true);
    const res = await shareResult(text);
    setBusy(false);
    if (res.method === "copy") toast.success(s[3]);
    if (res.ok) onClose?.();
  };
  const copy = async () => {
    if (await copyToClipboard(text)) { setCopied(true); toast.success(s[3]); }
  };
  return (
    <div className="fixed inset-0 z-[95] grid place-items-end bg-black/70 p-3 sm:place-items-center" role="dialog" aria-modal="true" aria-label={s[0]} onClick={onClose}>
      <div className="panel-cartoon max-h-[92dvh] w-full max-w-sm overflow-y-auto p-5" onClick={(e) => e.stopPropagation()}>
        <p className="font-heading text-center text-2xl font-extrabold text-indigo-950">{s[0]}</p>
        <p className="mt-2 whitespace-pre-line rounded-2xl bg-indigo-50 p-3 text-sm font-semibold text-indigo-950" dir="auto">{text}</p>
        <button onClick={native} disabled={busy} className="btn-3d btn-green mt-4 h-14 w-full text-2xl">📤 {s[1]}</button>
        <div className="mt-3 grid grid-cols-3 gap-2" dir="ltr">
          {shareLinks(text, url).map((l) => (
            <a key={l.id} href={l.href} target="_blank" rel="noopener noreferrer"
              className="flex flex-col items-center gap-1 rounded-2xl border-[3px] border-indigo-100 bg-white py-3 text-sm font-extrabold text-indigo-950 active:scale-95">
              <span className="text-2xl">{l.emoji}</span>{l.label}
            </a>
          ))}
        </div>
        <button onClick={copy} className="btn-3d btn-blue mt-3 h-12 w-full text-lg">{copied ? `✅ ${s[3]}` : `🔗 ${s[2]}`}</button>
        <button onClick={onClose} className="mt-2 w-full text-base font-bold text-indigo-900/80 underline">{s[4]}</button>
      </div>
    </div>
  );
}
export default ShareSheet;
