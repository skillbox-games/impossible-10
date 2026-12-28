import { LEVEL_META, PREMIUM_PERKS } from "@/lib/gameData";
import { cn } from "@/lib/utils";
import { useLang } from "@/lib/i18n";
import { t2 } from "@/lib/i18n2";

export function Panel({ children, className }) {
  return (
    <div
      className={cn(
        "rounded-2xl border border-white/10 bg-white/[0.035] p-5 backdrop-blur-sm",
        className,
      )}
    >
      {children}
    </div>
  );
}

export function LevelList() {
  const lang = useLang();
  return (
    <div className="grid gap-2">
      {LEVEL_META.map((lvl) => (
        <div
          key={lvl.n}
          className={cn(
            "flex items-center gap-3 rounded-xl border px-3.5 py-2.5",
            lvl.n === 10
              ? "border-rose-400/40 bg-rose-500/10"
              : "border-white/10 bg-white/[0.02]",
          )}
        >
          <span
            className={cn(
              "font-heading w-7 shrink-0 text-sm",
              lvl.n === 10 ? "text-rose-400" : "text-emerald-300/80",
            )}
          >
            {String(lvl.n).padStart(2, "0")}
          </span>
          <span className="min-w-0 flex-1">
            <span className="block text-sm font-bold text-white">{t2(lang, "lvl" + lvl.n + "Name")}</span>
            <span className="block text-xs text-white/70">{t2(lang, "lvl" + lvl.n + "Tag")}</span>
          </span>
          <span className="text-lg leading-none">{lvl.icon}</span>
        </div>
      ))}
    </div>
  );
}

export function PremiumTeaser() {
  const lang = useLang();
  return (
    <Panel className="relative overflow-hidden border-fuchsia-400/25 bg-fuchsia-500/[0.06]">
      <div className="absolute -right-10 -top-10 h-32 w-32 rounded-full bg-fuchsia-500/25 blur-3xl" />
      <div className="relative">
        <div className="flex items-center gap-2">
          <span className="rounded-full bg-fuchsia-500/20 px-2.5 py-1 text-xs font-bold uppercase tracking-widest text-fuchsia-300">
            {t2(lang, "comingSoon")}
          </span>
          <span className="text-xs font-bold uppercase tracking-widest text-white/70">
            {t2(lang, "premium")}
          </span>
        </div>
        <h3 className="font-heading mt-3 text-xl text-white">{t2(lang, "unlockUnfair")}</h3>
        <ul className="mt-3 grid gap-2">
          {PREMIUM_PERKS.map((p, i) => (
            <li key={p.title} className="flex gap-2.5 text-sm">
              <span className="mt-0.5 text-fuchsia-400">✦</span>
              <span>
                <span className="font-bold text-white/90">{t2(lang, "perk" + i + "Title")}</span>
                <span className="text-white/70"> — {t2(lang, "perk" + i + "Desc")}</span>
              </span>
            </li>
          ))}
        </ul>
        <button
          disabled
          className="font-heading mt-4 h-11 w-full cursor-not-allowed rounded-xl border border-white/10 bg-white/5 text-sm text-white/70"
        >
          {t2(lang, "lockedNoPayments")}
        </button>
      </div>
    </Panel>
  );
}

export function LegalLinks() {
  const lang = useLang();
  return (
    <div className="flex items-center justify-center gap-4 text-xs font-bold uppercase tracking-wider text-white/70">
      <a href="#/about" className="px-2 py-2 hover:text-white/70">{t2(lang, "about")}</a>
      <a href="#/contact" className="px-2 py-2 hover:text-white/70">{t2(lang, "contact")}</a>
      <a href="#/privacy" className="px-2 py-2 hover:text-white/70">
        {t2(lang, "privacy")}
      </a>
      <a href="#/terms" className="px-2 py-2 hover:text-white/70">
        {t2(lang, "terms")}
      </a>
    </div>
  );
}