import { Link } from "@tanstack/react-router";
import { useLang } from "@/lib/i18n";
import { t4 } from "@/lib/i18n4";

export function NotFound({ children }) {
  const lang = useLang();
  return (
    <main className="mx-auto flex max-w-md flex-col items-center gap-4 px-4 py-20 text-center">
      <span aria-hidden="true" className="animate-bounce-soft text-7xl">🦊🕳️</span>
      <h1 className="font-heading text-outline text-4xl font-extrabold text-white">{t4(lang, "notfound_title")}</h1>
      <p className="font-semibold text-white/85 text-outline-sm">
        {children ?? t4(lang, "notfound_body")}
      </p>
      <div className="flex flex-wrap justify-center gap-3">
        <button onClick={() => (window.history.length > 1 ? window.history.back() : (window.location.hash = "#/"))} className="btn-3d btn-pink px-6 py-3 text-lg">{t4(lang, "notfound_back")}</button>
        <Link to="/" className="btn-3d btn-green px-6 py-3 text-lg">{t4(lang, "notfound_play")}</Link>
      </div>
    </main>
  );
}
