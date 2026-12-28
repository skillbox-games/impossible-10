import { useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { toast } from "sonner";
import { ShopItemCard, ChestCard } from "@/components/shop/ShopItemCard";
import { ChestModal } from "@/components/shop/ChestModal";
import { DiscountBanner } from "@/components/shop/DiscountBanner";
import { CardsSection } from "@/components/game/BattleCards";
import { useProfile } from "@/lib/ProfileContext";
import {
  CHEST_PRICE,
  EFFECTS,
  FRAMES,
  MAX_HEART_UPGRADES,
  POWER_UPS,
  PREMIUM_PACKS,
  SHOP_INDEX,
  SKINS,
  rollChest,
} from "@/lib/economy";
import { discountedPrice, isDiscountActive } from "@/lib/discount";
import { cn } from "@/lib/utils";
import { t, useLang } from "@/lib/i18n";
import { t4 } from "@/lib/i18n4";
import { IS_PORTAL } from "@/lib/portal";

export const Route = createFileRoute("/_app/shop")({
  head: () => ({ meta: [{ title: "Shop — TRAP TOWN 10" }] }),
  component: ShopPage,
});

// Portal: no premium $-packs tab (IAP is invite-only on CrazyGames).
const TABS = [
  { id: "power", labelKey: "shop_tabPower" },
  { id: "style", labelKey: "shop_tabStyle" },
  { id: "cards", labelKey: "cards" },
  ...(IS_PORTAL ? [] : [{ id: "premium", labelKey: "shop_tabPremium" }]),
];

function ShopPage() {
  const lang = useLang();
  const tr = (key, fallback) => { const s = t(lang, key); return s === key ? fallback : s; };
  const itemName = (item) => tr("item_" + item.id, item.name);
  const { profile, buyItem, equip, spend, addCurrency, addItem, grantCosmetic } = useProfile();
  const [tab, setTab] = useState("power");
  const [busy, setBusy] = useState(false);
  const [chestOpen, setChestOpen] = useState(false);

  const chestPrice = discountedPrice(CHEST_PRICE, profile);

  const handleBuy = async (item) => {
    setBusy(true);
    const res = await buyItem(item);
    setBusy(false);
    if (res.ok) {
      toast.success(t(lang, "shop_unlocked").replace("{name}", itemName(item)));
    } else if (res.reason === "funds") {
      toast.error(t(lang, "shop_notEnoughCurrency"), {
        description: res.field === "gems" ? t(lang, "shop_earnGems") : t(lang, "shop_earnCoins"),
      });
    } else if (res.reason === "owned") {
      toast(t(lang, "shop_alreadyOwn"));
    } else if (res.reason === "no-profile") {
      toast(t4(lang, "guest_playFirst"));
    } else if (res.reason === "locked") {
      toast.error(t(lang, "shop_buyPrevTier"));
    } else {
      toast.error(t(lang, "shop_cantBuy"));
    }
  };

  const handleEquip = async (item) => {
    const res = await equip(item);
    if (res) toast.success(t(lang, "shop_equippedToast").replace("{name}", itemName(item)));
    else toast.error(t(lang, "shop_cantBuy"));
  };

  const roll = async () => {
    const ok = await spend({ coins: chestPrice });
    if (!ok) {
      toast.error(t(lang, "shop_notEnoughCoinsChest"));
      return { icon: "🪙", title: t(lang, "shop_noCoins"), sub: "" };
    }
    const r = rollChest();
    if (r.type === "coins") {
      await addCurrency({ coins: r.amount });
      return { icon: "🪙", title: t(lang, "shop_plusCoins").replace("{n}", r.amount), sub: t(lang, "shop_chestCoinsSub") };
    }
    if (r.type === "gems") {
      await addCurrency({ gems: r.amount });
      return { icon: "💎", title: t(lang, "shop_plusGems").replace("{n}", r.amount), sub: t(lang, "shop_chestGemsSub") };
    }
    if (r.type === "powerup") {
      const item = SHOP_INDEX[r.id];
      await addItem(item.field, 1);
      return { icon: item.icon, title: itemName(item), sub: t(lang, "shop_addedInventory") };
    }
    const granted = await grantCosmetic(r.id);
    if (granted?.converted) {
      return { icon: "🪙", title: t(lang, "shop_plusCoins").replace("{n}", 150), sub: t4(lang, "shop_dupConverted") };
    }
    return { icon: "🎨", title: tr("item_" + r.id, r.name), sub: t(lang, "shop_newCosmetic") };
  };

  return (
    <div>
      <header className="arena-banner px-4 py-5 text-center">
        <div className="animate-bounce-soft relative text-5xl">🛍️</div>
        <h1 className="font-heading text-outline relative mt-1 text-4xl font-extrabold text-white">🛒 {t(lang, "shop")}</h1>
        <p className="relative mt-1 text-sm font-bold text-white/90 text-outline-sm">
          {t(lang, "shop_headerSub")}
        </p>
      </header>

      {!IS_PORTAL && <DiscountBanner profile={profile} className="mt-4" />}

      <div role="tablist" aria-label={t(lang, "shop")} className="mt-4 flex gap-1 rounded-xl border border-white/10 bg-white/[0.04] p-1">
        {TABS.map((tb) => (
          <button
            key={tb.id}
            role="tab" aria-selected={tab === tb.id}
            onClick={() => setTab(tb.id)}
            className={cn(
              "min-h-11 min-w-0 flex-1 break-words rounded-lg px-1 py-2 text-[13px] font-bold uppercase leading-tight tracking-wide transition-colors sm:px-2 sm:text-sm sm:tracking-wider",
              tab === tb.id ? "bg-white text-[#0a0714]" : "text-white/75",
            )}
          >
            {tb.id === "cards" ? "🎴 " : ""}{t(lang, tb.labelKey)}
          </button>
        ))}
      </div>

      {isDiscountActive(profile) && (
        <p className="mt-2 text-center text-xs font-bold uppercase tracking-wider text-emerald-300">
          {t(lang, "shop_discountApplied")}
        </p>
      )}

      {tab === "power" && (
        <div className="mt-4 grid gap-2.5">
          <ChestCard profile={profile} onOpen={() => setChestOpen(true)} busy={busy} />
          {POWER_UPS.map((item) => (
            <ShopItemCard
              key={item.id}
              item={item}
              profile={profile}
              onBuy={handleBuy}
              onEquip={handleEquip}
              busy={busy}
            />
          ))}
          {MAX_HEART_UPGRADES.map((item) => (
            <ShopItemCard
              key={item.id}
              item={item}
              profile={profile}
              onBuy={handleBuy}
              onEquip={handleEquip}
              busy={busy}
            />
          ))}
        </div>
      )}

      {tab === "cards" && (
        <div className="mt-4"><CardsSection /></div>
      )}

      {tab === "style" && (
        <div className="mt-4 grid gap-5">
          <Section title={t(lang, "shop_themes")} note={t(lang, "shop_themesNote")} items={SKINS} {...{ profile, handleBuy, handleEquip, busy }} />
          <Section title={t(lang, "shop_frames")} items={FRAMES} {...{ profile, handleBuy, handleEquip, busy }} />
          <Section title={t(lang, "shop_effects")} note={t(lang, "shop_effectsNote")} items={EFFECTS} {...{ profile, handleBuy, handleEquip, busy }} />
        </div>
      )}

      {!IS_PORTAL && tab === "premium" && (
        <div className="mt-4 grid gap-3">
          <div className="rounded-2xl border border-amber-400/30 bg-amber-400/[0.07] p-4">
            <p className="text-xs font-bold uppercase tracking-[0.2em] text-amber-300">
              {t(lang, "shop_comingSoon")}
            </p>
            <p className="mt-1 text-xs text-white/80">
              {t(lang, "shop_premiumNote")}
            </p>
          </div>
          {PREMIUM_PACKS.map((pack) => (
            <div
              key={pack.id}
              className={cn("rounded-2xl border border-white/12 bg-gradient-to-br p-4", pack.accent)}
            >
              <div className="flex items-center justify-between">
                <p className="font-heading text-lg text-white">{tr("premium_" + pack.id, pack.name)}</p>
                <span className="text-sm font-bold text-white/70">{pack.price}</span>
              </div>
              <ul className="mt-2 grid gap-1">
                {pack.perks.map((perk, i) => (
                  <li key={perk} className="text-sm text-white/75">
                    • {tr("premiumPerk_" + pack.id + "_" + i, perk)}
                  </li>
                ))}
              </ul>
              <button
                disabled
                className="mt-3 h-11 w-full cursor-not-allowed rounded-xl border border-white/10 bg-white/5 text-sm font-bold uppercase tracking-wider text-white/70"
              >
                {t(lang, "shop_comingSoon")}
              </button>
            </div>
          ))}
          <p className="pb-2 text-center text-xs text-white/70">
            {t(lang, "shop_premiumFooter")}
          </p>
        </div>
      )}

      <ChestModal
        open={chestOpen}
        onClose={() => setChestOpen(false)}
        onRoll={roll}
        price={chestPrice}
        canAfford={(profile?.coins || 0) >= chestPrice}
      />
    </div>
  );
}

function Section({ title, note, items, profile, handleBuy, handleEquip, busy }) {
  return (
    <section>
      <div className="mb-2 flex items-baseline justify-between">
        <h2 className="font-heading text-xs uppercase tracking-[0.22em] text-white/70">{title}</h2>
        {note && <span className="text-xs text-white/70">{note}</span>}
      </div>
      <div className="grid gap-2.5">
        {items.map((item) => (
          <ShopItemCard
            key={item.id}
            item={item}
            profile={profile}
            onBuy={handleBuy}
            onEquip={handleEquip}
            busy={busy}
          />
        ))}
      </div>
    </section>
  );
}