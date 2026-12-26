import { useEffect, useState } from "react";
import { motionOk } from "@/lib/a11y";
import { toast } from "sonner";
import confetti from "canvas-confetti";
import { CARDS, CARD_INDEX, MAX_CARD_COPIES, PACKS, RARITIES, addCardCopies, rollPack } from "@/lib/cards";
import { useProfile } from "@/lib/ProfileContext";
import { playTone } from "@/lib/sound";
import { cn } from "@/lib/utils";
import { t, useLang } from "@/lib/i18n";
import { t4 } from "@/lib/i18n4";
import { discountedPrice, isDiscountActive } from "@/lib/discount";

// Rarity chip ink: every rarity colour is pale, so white text on it was
// unreadable — dark ink on the pale chip instead.
const RARITY_INK = { common: "#334155", rare: "#082f49", epic: "#3b0764", legendary: "#451a03", mythic: "#164e63" };

// Original booster-style card: rarity frame, art window, power stars, and a
// ×N badge + pips for the copies (single-run uses) still in the inventory.
export function BattleCard({ id, count = 0, equipped, onClick, small, locked }) {
  const lang = useLang();
  const tr = (key, fallback) => { const s = t(lang, key); return s === key ? fallback : s; };
  const card = CARD_INDEX[id]; if (!card) return null;
  const r = RARITIES[card.rarity];
  const Tag = onClick ? "button" : "div";
  return (
    <Tag onClick={onClick} {...(onClick ? { "aria-pressed": !!equipped } : { role: "img" })}
      aria-label={`${tr("card_" + card.id, card.name)}: ${tr("cardDesc_" + card.id, card.desc)}${locked ? " · " + t4(lang, "cards_locked") : ""}${equipped ? " · " + t(lang, "cards_equipped") : ""}${count > 0 ? " · " + t(lang, "cards_levelAria").replace("{n}", count) : ""}`}
      className={cn("card-shine relative flex h-full w-full flex-col rounded-[20px] p-[5px] text-center transition-transform",
        onClick && "active:scale-95", equipped && "ring-4 ring-emerald-300")}
      style={{ background: r.frame, boxShadow: `0 6px 0 rgba(0,0,0,.35), 0 0 ${small ? 12 : 26}px ${r.glow}` }}>
      <span className="flex flex-1 flex-col rounded-[16px] bg-[#1e1b4b]/95 px-1.5 pb-2 pt-1.5">
        <span className="flex items-center justify-between gap-1">
          <span className="rounded-full px-1.5 py-px text-[9px] font-black uppercase tracking-wide"
            style={{ background: r.color, color: RARITY_INK[card.rarity] }}>{tr("rarity_" + card.rarity, r.label)}</span>
          <span className="text-[10px] leading-none text-amber-300">{"★".repeat(r.stars)}</span>
        </span>
        <span className="relative mt-1 grid place-items-center overflow-hidden rounded-xl border-2 border-white/70"
          style={{ background: r.art, minHeight: small ? 64 : 92 }}>
          <span className="absolute inset-0 opacity-30"
            style={{ background: "radial-gradient(circle at 50% 110%, rgba(255,255,255,.9), transparent 60%)" }} />
          <span className={cn("relative drop-shadow-[0_4px_6px_rgba(0,0,0,.45)]", small ? "text-4xl" : "text-6xl", locked && "grayscale")}>
            {locked ? "❓" : card.emoji}
          </span>
        </span>
        <span className="font-heading mt-1.5 text-[13px] font-extrabold leading-tight text-white text-outline-sm">
          {locked ? "🔒 " : ""}{tr("card_" + card.id, card.name)}
        </span>
        <span className={cn("mt-0.5 font-semibold leading-snug text-white/90", small ? "text-[10.5px]" : "text-[11.5px]")}>
          {tr("cardDesc_" + card.id, card.desc)}
        </span>
        <span className="mt-auto flex items-center justify-center gap-1 pt-1.5">
          {count > 0 && (
            <span className="flex gap-[3px]" aria-hidden="true">
              {[1,2,3,4,5].map((i) => (
                <span key={i} className={cn("h-2 w-2 rounded-full border border-white/80", i <= count ? "bg-amber-300" : "bg-white/20")} />
              ))}
            </span>
          )}
          {count >= MAX_CARD_COPIES && <span className="text-[9px] font-black text-amber-300">MAX</span>}
        </span>
      </span>
      {count > 0 && (
        <span className="absolute -right-1.5 -top-1.5 grid h-7 min-w-7 place-items-center rounded-full border-[2.5px] border-white bg-sky-700 px-1 text-xs font-black text-white shadow-lg">
          ×{count}
        </span>
      )}
      {equipped && (
        <span className="absolute -left-1.5 -top-1.5 rounded-full border-[2.5px] border-white bg-emerald-700 px-2 py-px text-[10px] font-black text-white shadow-lg">
          {t(lang, "cards_equipped")}
        </span>
      )}
    </Tag>
  );
}

function PackOpening({ pack, ids, owned, onClose }) {
  const lang = useLang();
  const { profile } = useProfile();
  const [stage, setStage] = useState("shake");
  // Cards are already granted before this opens, so Escape can safely
  // close it (keyboard users were trapped with no way out).
  useEffect(() => {
    const onKey = (e) => { if (e.key === "Escape") onClose(); };
    document.addEventListener("keydown", onKey);
    const prev = document.body.style.overflow; document.body.style.overflow = "hidden";
    return () => { document.removeEventListener("keydown", onKey); document.body.style.overflow = prev; };
  }, [onClose]);
  const open = () => {
    setStage("reveal");
    playTone("win", profile?.sound_on !== false);
    if (motionOk(profile)) confetti({ particleCount: 130, spread: 100, origin: { y: 0.45 }, colors: ["#f59e0b", "#ec4899", "#38bdf8", "#22c55e", "#a855f7"] });
  };
  return (
    <div role="dialog" aria-modal="true" aria-label={stage === "shake" ? t(lang, "cards_newPack") : t(lang, "cards_youGot")}
      className="fixed inset-0 z-[60] flex overflow-x-clip overflow-y-auto overscroll-contain bg-[#1e1b4b]/92 px-4 py-6 backdrop-blur">
      <div className="relative m-auto w-full max-w-md text-center">
        <div className="rays pointer-events-none absolute left-1/2 top-1/2 h-[520px] w-[520px] -translate-x-1/2 -translate-y-1/2" />
        <div className="relative">
          <span className="ribbon text-lg">{stage === "shake" ? t(lang, "cards_newPack") : t(lang, "cards_youGot")}</span>
          {stage === "shake" ? (
            <>
              <button onClick={open} autoFocus className="animate-pack mx-auto mt-8 grid h-56 w-40 place-items-center rounded-[28px] border-4 border-white text-8xl shadow-[0_14px_0_rgba(0,0,0,.35),0_30px_50px_rgba(0,0,0,.5)]"
                style={{ background: "linear-gradient(165deg,#d97706,#db2777 55%,#7c3aed)" }} aria-label={t(lang, "cards_tapOpenAria")}>
                {pack.emoji}
              </button>
              <p className="font-heading mt-6 animate-pulse text-2xl font-extrabold text-white text-outline">{t(lang, "cards_tapOpen")}</p>
            </>
          ) : (
            <>
              <div className="mt-8 grid grid-cols-3 gap-3">
                {ids.map((id, i) => (
                  <div key={i} className="animate-card-reveal" style={{ animationDelay: `${i * 0.28}s` }}>
                    <BattleCard id={id} count={owned[id] || 1} />
                  </div>
                ))}
              </div>
              <button onClick={onClose} autoFocus className="btn-3d btn-green mt-8 px-12 py-3.5 text-2xl">{t(lang, "cards_awesome")}</button>
            </>
          )}
        </div>
      </div>
    </div>
  );
}

export function CardsSection() {
  const lang = useLang();
  const tr = (key, fallback) => { const s = t(lang, key); return s === key ? fallback : s; };
  const { profile, spend, setPref, addCurrency, syncAchievementsNow } = useProfile();
  const [opening, setOpening] = useState(null);
  const [busy, setBusy] = useState(false);
  const owned = profile?.cards || {};
  const equipped = profile?.equipped_cards || [];
  const ownedCount = CARDS.filter((c) => owned[c.id]).length;

  const buyPack = async (pack) => {
    if (busy) return;
    // Guest with no profile yet: this used to be a silent dead button.
    if (!profile) { toast(t4(lang, "guest_playFirst")); return; }
    setBusy(true);
    // Registration discount covers the whole shop, card packs included.
    const price = discountedPrice(pack.price, profile);
    const ok = await spend(pack.currency === "gems" ? { gems: price } : { coins: price });
    if (!ok) { setBusy(false); toast.error(pack.currency === "gems" ? t(lang, "cards_notEnoughGems") : t(lang, "shop_notEnoughCoins") + " 🪙"); return; }
    const ids = rollPack(pack);
    // Duplicates are extra single-run copies; a copy drawn while that
    // card's inventory is already full converts to coins instead.
    const { cards, refund } = addCardCopies(owned, ids);
    let merged = await setPref("cards", cards);
    if (refund) { merged = await addCurrency({ coins: refund }); toast(t(lang, "cards_maxDup").replace("{n}", refund)); }
    await syncAchievementsNow(merged);
    setBusy(false);
    setOpening({ pack, ids });
  };

  const toggleEquip = async (id) => {
    if (!owned[id]) return;
    let next;
    if (equipped.includes(id)) next = equipped.filter((x) => x !== id);
    else if (equipped.length >= 3) { toast.error(t(lang, "cards_max3")); return; }
    else { next = [...equipped, id]; playTone("pop", profile?.sound_on !== false); }
    await setPref("equipped_cards", next);
  };

  return (
    <div>
      {/* plain how-to: what cards do and how to use them, in one breath */}
      <p className="panel-cartoon mb-4 px-4 py-3 text-center text-sm font-bold leading-snug text-indigo-950">
        🎴 {t4(lang, "cards_how")}
      </p>
      {/* equipped slots */}
      <div className="panel-dark p-4">
        <p className="font-heading text-center text-lg font-extrabold text-white text-outline-sm">
          {t(lang, "cards_deck")} <span className="text-amber-300">{equipped.length}/3</span>
        </p>
        <div className="mx-auto mt-3 grid max-w-sm grid-cols-3 gap-3">
          {[0, 1, 2].map((i) => equipped[i] ? (
            <BattleCard key={equipped[i]} id={equipped[i]} count={owned[equipped[i]]} equipped small
              onClick={() => toggleEquip(equipped[i])} />
          ) : (
            <div key={i} className="grid min-h-[132px] place-items-center rounded-[20px] border-[3px] border-dashed border-white/40 bg-white/[0.06] text-center">
              <span className="text-3xl opacity-50">🎴</span>
              <span className="px-1 text-[11px] font-bold text-white/80">{t(lang, "cards_emptySlot")}<br />{t(lang, "cards_tapBelow")}</span>
            </div>
          ))}
        </div>
      </div>

      {/* packs */}
      <p className="font-heading mb-2 mt-6 text-center text-xl font-extrabold text-white text-outline">{t(lang, "cards_packs")}</p>
      <div className="grid grid-cols-3 gap-2.5">
        {PACKS.map((p, i) => (
          <button key={p.id} onClick={() => buyPack(p)} disabled={busy}
            className="relative rounded-[24px] border-[3px] border-white p-3 text-center shadow-[0_7px_0_rgba(0,0,0,.35),0_16px_28px_rgba(0,0,0,.35)] transition-transform active:translate-y-1 disabled:opacity-50"
            style={{ background: ["linear-gradient(165deg,#0284c7,#1d4ed8)", "linear-gradient(165deg,#9333ea,#6d28d9)", "linear-gradient(165deg,#d97706,#be185d 60%,#7c3aed)"][i] }}>
            <span className="block text-5xl drop-shadow-[0_4px_6px_rgba(0,0,0,.4)]">{p.emoji}</span>
            <span className="font-heading mt-1 block text-sm font-extrabold leading-tight text-white text-outline-sm">{tr("pack_" + p.id, p.name)}</span>
            <span className="mt-0.5 block text-[11px] font-bold leading-snug text-white text-outline-sm">{tr("packDesc_" + p.id, p.desc)}</span>
            <span className="mt-2 inline-block rounded-full border-2 border-white bg-black/30 px-3 py-1 text-sm font-black text-white">
              {isDiscountActive(profile) && (
                <span className="mr-1 text-white/75 line-through">{p.price.toLocaleString()}</span>
              )}
              {discountedPrice(p.price, profile).toLocaleString()} {p.currency === "gems" ? "💎" : "🪙"}
            </span>
          </button>
        ))}
      </div>

      <p className="mt-2 text-center text-xs font-semibold text-white/70 text-outline-sm">
        {t(lang, "cards_odds")}
      </p>

      {/* album */}
      <p className="font-heading mb-1 mt-6 text-center text-xl font-extrabold text-white text-outline">
        {t(lang, "cards_album")} <span className="text-amber-300">{ownedCount}/{CARDS.length}</span>
      </p>
      <p className="mb-3 text-center text-sm font-semibold text-white/85 text-outline-sm">
        {t(lang, "cards_tapEquipNote")}
      </p>
      <div className="grid grid-cols-3 gap-3 sm:grid-cols-5">
        {CARDS.map((c) => (
          <BattleCard key={c.id} id={c.id} count={owned[c.id] || 0} locked={!owned[c.id]}
            equipped={equipped.includes(c.id)} small
            onClick={owned[c.id] ? () => toggleEquip(c.id) : undefined} />
        ))}
      </div>

      {opening && (
        <PackOpening pack={opening.pack} ids={opening.ids} owned={owned}
          onClose={() => setOpening(null)} />
      )}
    </div>
  );
}
