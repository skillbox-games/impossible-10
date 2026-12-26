import { useEffect, useState } from "react";
import { verifiedNicknames } from "@/lib/account";
import { useLang } from "@/lib/i18n";
import { t2 } from "@/lib/i18n2";

/** Which of these nicknames belong to registered accounts (server-checked).
 *  Returns a Set of lower-cased verified nicknames (empty until loaded /
 *  when the v16 RPC is not installed yet). */
export function useVerifiedNicks(nicks) {
  const key = [...new Set((nicks || []).filter(Boolean))].sort().join("|");
  const [verified, setVerified] = useState(() => new Set());
  useEffect(() => {
    if (!key) { setVerified(new Set()); return; }
    let alive = true;
    verifiedNicknames(key.split("|"))
      .then((set) => { if (alive && set) setVerified(set); })
      .catch(() => {});
    return () => { alive = false; };
  }, [key]);
  return verified;
}

/** ✓ badge shown only next to server-verified (registered) nicknames, so a
 *  guest using a copycat name is visibly unverified. */
export function VerifiedBadge({ show }) {
  const lang = useLang();
  if (!show) return null;
  return (
    <span
      title={t2(lang, "registeredPlayer")}
      aria-label={t2(lang, "registeredPlayer")}
      className="inline-flex h-3.5 w-3.5 shrink-0 items-center justify-center rounded-full bg-sky-400 text-[9px] font-black leading-none text-sky-950"
    >
      ✓
    </span>
  );
}
