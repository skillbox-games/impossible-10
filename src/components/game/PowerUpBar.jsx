import { cn } from "@/lib/utils";
import { useLang } from "@/lib/i18n";
import { t3 } from "@/lib/i18n3";

export function PowerUpBar({ profile, meta, onPlus5, onHint, busy }) {
  const lang = useLang();
  const showPlus = meta?.timed;
  const showHint = meta?.hint;

  return (
    <div className="flex w-full items-center gap-1.5">
      {showPlus && (
        <Boost
          icon="⏱"
          label={t3(lang, "plus5s")}
          count={profile?.plus5s || 0}
          onClick={onPlus5}
          busy={busy}
          tone="emerald"
        />
      )}
      {showHint && (
        <Boost
          icon="💡"
          label={t3(lang, "hint")}
          count={profile?.hints || 0}
          onClick={onHint}
          busy={busy}
          tone="amber"
        />
      )}
      <div className="ml-auto flex items-center gap-2 text-xs tabular-nums text-white/70">
        <span role="img" aria-label={t3(lang, "skipTokens")} title={t3(lang, "skipTokens")}>⏭ {profile?.skip_tokens || 0}</span>
        <span role="img" aria-label={t3(lang, "extraLives")} title={t3(lang, "extraLives")}>❤️ {profile?.extra_lives || 0}</span>
        <span role="img" aria-label={t3(lang, "shields")} title={t3(lang, "shields")}>🛡 {profile?.shields || 0}</span>
      </div>
    </div>
  );
}

function Boost({ icon, label, count, onClick, busy, tone }) {
  const disabled = busy || count <= 0;
  return (
    <button
      onClick={onClick}
      disabled={disabled}
      className={cn(
        "flex min-h-11 items-center gap-1 rounded-lg border px-3 py-1 text-xs font-bold uppercase tracking-wider transition-all active:scale-95",
        disabled
          ? "border-white/10 bg-white/[0.03] text-white/55"
          : tone === "amber"
            ? "border-amber-400/50 bg-amber-400/10 text-amber-300"
            : "border-emerald-400/50 bg-emerald-400/10 text-emerald-300",
      )}
    >
      <span>{icon}</span>
      {label}
      <span className="opacity-60">×{count}</span>
    </button>
  );
}

export default PowerUpBar;