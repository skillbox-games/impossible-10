import { useEffect, useState } from "react";
import { LANGS, detectLang, getLang, setLang, t, useLang } from "@/lib/i18n";

// First-start language picker (once) + reusable grid for Settings.
export function LanguageGrid({ onPick }) {
  const lang = useLang();
  return (
    <div className="grid grid-cols-2 gap-2.5">
      {LANGS.map((l) => (
        <button key={l.code} onClick={() => { setLang(l.code); onPick?.(l.code); }}
          aria-pressed={lang === l.code}
          className={`flex items-center gap-2.5 rounded-2xl border-[3px] px-3.5 py-3 text-left font-extrabold transition active:scale-95 ${
            lang === l.code
              ? "border-white bg-gradient-to-b from-emerald-300 to-emerald-500 text-emerald-950 shadow-[0_5px_0_#065f46]"
              : "border-white/70 bg-white/95 text-indigo-950 shadow-[0_5px_0_rgba(30,27,75,.45)]"}`}>
          <span className="text-2xl">{l.flag}</span>
          <span className="min-w-0">
            <span className="block truncate text-base leading-tight">{l.native}</span>
            <span className="block text-xs font-bold opacity-80">{l.name}</span>
          </span>
        </button>
      ))}
    </div>
  );
}

export function LanguageGate() {
  // One less wall: if the device language is one of ours, use it
  // silently (flags on the welcome gate + Settings can change it).
  // The picker only appears when the device language is unsupported.
  const [detected] = useState(() => detectLang(
    typeof navigator !== "undefined" ? (navigator.languages || [navigator.language]) : []));
  const [open, setOpen] = useState(() => !getLang() && !detected);
  useEffect(() => {
    if (!getLang() && detected) setLang(detected);
  }, [detected]);
  const lang = useLang();
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-[70] flex items-center justify-center overflow-y-auto bg-black/85 px-4 py-6 backdrop-blur"
      role="dialog" aria-modal="true" aria-label={t(lang, "choose")}>
      <div className="panel-cartoon w-full max-w-md p-5 sm:p-6">
        <div className="text-center">
          <div className="animate-bounce-soft text-6xl">🌍</div>
          <h2 className="ribbon mt-2 text-2xl">{t(lang, "choose")}</h2>
          <p className="mt-2 text-sm font-bold text-indigo-900/70">
            עברית · English · العربية · Русский · Español · Português · Français · Deutsch · हिन्दी · Türkçe
          </p>
        </div>
        <div className="mt-4">
          <LanguageGrid onPick={() => setOpen(false)} />
        </div>
      </div>
    </div>
  );
}
