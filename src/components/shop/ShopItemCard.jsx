import { Check, Lock, ShoppingCart } from "lucide-react";
import { CHEST_PRICE, RARITY, isOwned } from "@/lib/economy";
import { DISCOUNT_PCT, discountedPrice, isDiscountActive } from "@/lib/discount";
import { cn } from "@/lib/utils";
import { t, useLang } from "@/lib/i18n";
import { tEvent } from "@/lib/saturdayEvent";

const KIND_ICON = { skin: "🎨", frame: "🖼", effect: "✨", powerup: "⚡" };

export function ShopItemCard({ item, profile, onBuy, onEquip, busy }) {
  const lang = useLang();
  const tr = (key, fallback) => {
    if (key === "item_party") return tEvent(lang, "skinName");
    if (key === "item_frame_party") return tEvent(lang, "frameName");
    const s = t(lang, key); return s === key ? fallback : s;
  };
  const rarity = RARITY[item.rarity] || RARITY.common;
  const maxHearts = profile?.max_hearts || 3;
  const owned = isOwned(profile, item);
  const equipped =
    (item.kind === "skin" && profile?.equipped_skin === item.id) ||
    (item.kind === "frame" && profile?.equipped_frame === item.id) ||
    (item.kind === "effect" && profile?.equipped_effect === item.id);
  const count = item.kind === "powerup" ? profile?.[item.field] || 0 : 0;

  return (
    <div
      className={cn(
        "relative overflow-hidden rounded-2xl border bg-white/[0.04] p-3.5 transition-all",
        rarity.border,
        equipped && "ring-2 ring-emerald-400/60",
      )}
    >
      {isDiscountActive(profile) && item.price > 0 && (
        <span className="absolute end-2 top-2 z-10 rounded-full bg-emerald-400 px-2 py-0.5 text-xs font-black text-[#04121a]">-{DISCOUNT_PCT}%</span>
      )}
      <div className="flex items-start gap-3">
        <div className="grid h-11 w-11 shrink-0 place-items-center rounded-xl border border-white/10 bg-black/30 text-xl">
          {item.icon || KIND_ICON[item.kind] || "✨"}
        </div>
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-1.5">
            <p className="truncate text-sm font-bold text-white">{tr("item_" + item.id, item.name)}</p>
            {count > 0 && (
              <span className="rounded-full bg-emerald-400/20 px-1.5 text-xs font-bold text-emerald-300">
                ×{count}
              </span>
            )}
          </div>
          <p className="mt-0.5 line-clamp-2 text-sm leading-snug text-white/70">{tr("itemDesc_" + item.id, item.desc)}</p>
          <p className={cn("mt-1 text-sm font-bold uppercase tracking-[0.16em]", rarity.text)}>
            {tr("rarity_" + item.rarity, rarity.label)}
          </p>
        </div>
      </div>

      <div className="mt-3">
        {item.kind === "upgrade" ? (
          maxHearts >= item.to ? (
            <div className="flex h-11 items-center justify-center gap-1.5 rounded-lg border border-emerald-400/40 bg-emerald-400/10 text-sm font-bold uppercase tracking-wider text-emerald-300">
              <Check className="h-3.5 w-3.5" /> {t(lang, "shop_active")}
            </div>
          ) : maxHearts !== item.from ? (
            <div className="flex h-11 items-center justify-center gap-1.5 rounded-lg border border-white/10 bg-white/5 text-sm font-bold uppercase tracking-wider text-white/70">
              <Lock className="h-3.5 w-3.5" /> {t(lang, "shop_needsTier")}
            </div>
          ) : (
            <button
              disabled={busy}
              onClick={() => onBuy(item)}
              className="flex h-11 w-full items-center justify-center gap-1.5 rounded-lg border border-white/15 bg-white/[0.07] text-sm font-bold uppercase tracking-wider text-white transition-all active:scale-95 disabled:opacity-50"
            >
              <ShoppingCart className="h-3.5 w-3.5" /> <Price item={item} profile={profile} />
            </button>
          )
        ) : item.bossOnly ? (
          <div className="flex h-11 items-center justify-center gap-1.5 rounded-lg border border-amber-400/30 bg-amber-400/10 text-sm font-bold uppercase tracking-wider text-amber-300">
            <Lock className="h-3.5 w-3.5" /> {t(lang, "shop_beatLevel10")}
          </div>
        ) : item.tournamentOnly ? (
          <div className="flex h-11 items-center justify-center gap-1.5 rounded-lg border border-amber-400/30 bg-amber-400/10 text-sm font-bold uppercase tracking-wider text-amber-300">
            <Lock className="h-3.5 w-3.5" /> {t(lang, "shop_tournamentOnly")}
          </div>
        ) : item.eventOnly && !owned ? (
          <div className="flex h-11 items-center justify-center gap-1.5 rounded-lg border border-fuchsia-400/40 bg-fuchsia-400/10 text-sm font-bold uppercase tracking-wider text-fuchsia-200">
            <Lock className="h-3.5 w-3.5" /> 🎆 {tEvent(lang, "eventOnly")}
          </div>
        ) : item.chestOnly ? (
          <div className="flex h-11 items-center justify-center gap-1.5 rounded-lg border border-white/15 bg-white/5 text-sm font-bold uppercase tracking-wider text-white/75">
            <Lock className="h-3.5 w-3.5" /> {t(lang, "shop_chestExclusive")}
          </div>
        ) : item.starter ? (
          <div className="flex h-11 items-center justify-center rounded-lg border border-white/10 bg-white/[0.03] text-sm font-bold uppercase tracking-wider text-white/70">
            {t(lang, "shop_starterItem")}
          </div>
        ) : equipped ? (
          <div className="flex h-11 items-center justify-center gap-1.5 rounded-lg border border-emerald-400/40 bg-emerald-400/10 text-sm font-bold uppercase tracking-wider text-emerald-300">
            <Check className="h-3.5 w-3.5" /> {t(lang, "shop_equippedBtn")}
          </div>
        ) : owned ? (
          <button
            onClick={() => onEquip(item)}
            className="h-11 w-full rounded-lg border border-emerald-400/40 bg-emerald-400/10 text-sm font-bold uppercase tracking-wider text-emerald-300 transition-all active:scale-95"
          >
            {t(lang, "shop_equip")}
          </button>
        ) : (
          <button
            disabled={busy}
            onClick={() => onBuy(item)}
            className="flex h-11 w-full items-center justify-center gap-1.5 rounded-lg border border-white/15 bg-white/[0.07] text-sm font-bold uppercase tracking-wider text-white transition-all active:scale-95 disabled:opacity-50"
          >
            <ShoppingCart className="h-3.5 w-3.5" /> <Price item={item} profile={profile} />
          </button>
        )}
      </div>
    </div>
  );
}

function Price({ item, profile }) {
  const price = discountedPrice(item.price || 0, profile);
  const off = price !== (item.price || 0);
  const unit = item.currency === "gems" ? "💎" : "🪙";
  return (
    <span className="inline-flex items-center gap-1.5">
      <span>
        {Number(price).toLocaleString("en-US")} {unit}
      </span>
      {off && (
        <s className="text-sm font-medium opacity-50">
          {Number(item.price).toLocaleString("en-US")}
        </s>
      )}
    </span>
  );
}

export function ChestCard({ profile, onOpen, busy }) {
  const lang = useLang();
  const price = discountedPrice(CHEST_PRICE, profile);
  const owned = (profile?.coins || 0) >= price;
  return (
    <div className="relative overflow-hidden rounded-2xl border border-fuchsia-400/40 bg-gradient-to-br from-fuchsia-500/15 to-amber-400/10 p-4">
      <div className="absolute -right-8 -top-8 h-24 w-24 rounded-full bg-fuchsia-500/30 blur-2xl" />
      <div className="relative flex items-center gap-3">
        <span className="animate-float text-4xl">🎁</span>
        <div className="min-w-0 flex-1">
          <p className="font-heading text-base text-white">{t(lang, "shop_mysteryChest")}</p>
          <p className="text-sm text-white/75">{t(lang, "shop_chestCardSub").replace("{price}", price)}</p>
        </div>
      </div>
      <button
        onClick={onOpen}
        disabled={busy || !owned}
        className={cn(
          "mt-3 h-11 w-full rounded-xl text-[12px] font-bold uppercase tracking-wider transition-all active:scale-95",
          owned
            ? "bg-fuchsia-700 text-white shadow-[0_0_24px_-6px_rgba(232,64,255,0.9)]"
            : "border border-white/10 bg-white/5 text-white/70",
        )}
      >
        {owned ? t(lang, "shop_openChest").replace("{price}", price) : t(lang, "shop_needCoins").replace("{price}", price)}{price !== CHEST_PRICE && <> <s className="opacity-60">{CHEST_PRICE}</s> -{DISCOUNT_PCT}%</>}
      </button>
    </div>
  );
}

export default ShopItemCard;