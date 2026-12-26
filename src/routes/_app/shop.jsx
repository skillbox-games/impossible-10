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

export const Route = createFileRoute("/_app/shop")({
  head: () => ({ meta: [{ title: "Shop — IMPOSSIBLE 10" }] }),
  component: ShopPage,
});

const TABS = [
  { id: "power", label: "Power-Ups" },
  { id: "style", label: "Skins & Style" },
  { id: "cards", label: "🎴 Cards" },
  { id: "premium", label: "Premium" },
];

function ShopPage() {
  const lang = useLang();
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
      toast.success(`${item.name} unlocked`);
    } else if (res.reason === "funds") {
      toast.error("Not enough currency", {
        description:
          res.field === "gems"
            ? "Earn gems from milestones, tournaments and chests."
            : "Play runs, finish missions and claim daily rewards for coins.",
      });
    } else if (res.reason === "owned") {
      toast("You already own that");
    } else if (res.reason === "locked") {
      toast.error("Buy the previous heart tier first");
    } else {
      toast.error("That item can't be bought here");
    }
  };

  const handleEquip = async (item) => {
    await equip(item);
    toast.success(`${item.name} equipped`);
  };

  const roll = async () => {
    const ok = await spend({ coins: chestPrice });
    if (!ok) {
      toast.error("Not enough coins for a chest");
      return { icon: "🪙", title: "No coins", sub: "" };
    }
    const r = rollChest();
    if (r.type === "coins") {
      await addCurrency({ coins: r.amount });
      return { icon: "🪙", title: `+${r.amount} coins`, sub: "Straight back into your pocket." };
    }
    if (r.type === "gems") {
      await addCurrency({ gems: r.amount });
      return { icon: "💎", title: `+${r.amount} gems`, sub: "Rare drop. Don't spend it all at once." };
    }
    if (r.type === "powerup") {
      const item = SHOP_INDEX[r.id];
      await addItem(item.field, 1);
      return { icon: item.icon, title: item.name, sub: "Added to your inventory." };
    }
    await grantCosmetic(r.id);
    return { icon: "🎨", title: r.name, sub: "New cosmetic unlocked." };
  };

  return (
    <div>
      <header className="arena-banner px-4 py-5 text-center">
        <div className="animate-bounce-soft relative text-5xl">🛍️</div>
        <h1 className="font-heading text-outline relative mt-1 text-4xl font-extrabold text-white">🛒 {t(lang, "shop")}</h1>
        <p className="relative mt-1 text-sm font-bold text-white/90 text-outline-sm">
          Coins and gems only. No real money, no cards.
        </p>
      </header>

      <DiscountBanner profile={profile} className="mt-4" />

      <div className="mt-4 flex gap-1 rounded-xl border border-white/10 bg-white/[0.04] p-1">
        {TABS.map((t) => (
          <button
            key={t.id}
            onClick={() => setTab(t.id)}
            className={cn(
              "flex-1 rounded-lg px-2 py-2 text-sm font-bold uppercase tracking-wider transition-colors",
              tab === t.id ? "bg-white text-[#0a0714]" : "text-white/50",
            )}
          >
            {t.label}
          </button>
        ))}
      </div>

      {isDiscountActive(profile) && (
        <p className="mt-2 text-center text-xs font-bold uppercase tracking-wider text-emerald-300">
          Registration discount applied to every price below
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
          <Section title="Themes" note="Changes the whole app glow." items={SKINS} {...{ profile, handleBuy, handleEquip, busy }} />
          <Section title="Avatar frames" items={FRAMES} {...{ profile, handleBuy, handleEquip, busy }} />
          <Section title="Victory effects" note="Confetti style on a win." items={EFFECTS} {...{ profile, handleBuy, handleEquip, busy }} />
        </div>
      )}

      {tab === "premium" && (
        <div className="mt-4 grid gap-3">
          <div className="rounded-2xl border border-amber-400/30 bg-amber-400/[0.07] p-4">
            <p className="text-xs font-bold uppercase tracking-[0.2em] text-amber-300">
              Coming soon
            </p>
            <p className="mt-1 text-xs text-white/60">
              Real-money packs are switched off for now — they need payment setup that isn't
              enabled. Nothing here charges you, and the game never asks for card details.
            </p>
          </div>
          {PREMIUM_PACKS.map((pack) => (
            <div
              key={pack.id}
              className={cn("rounded-2xl border border-white/12 bg-gradient-to-br p-4", pack.accent)}
            >
              <div className="flex items-center justify-between">
                <p className="font-heading text-lg text-white">{pack.name}</p>
                <span className="text-sm font-bold text-white/70">{pack.price}</span>
              </div>
              <ul className="mt-2 grid gap-1">
                {pack.perks.map((perk) => (
                  <li key={perk} className="text-sm text-white/55">
                    • {perk}
                  </li>
                ))}
              </ul>
              <button
                disabled
                className="mt-3 h-10 w-full cursor-not-allowed rounded-xl border border-white/10 bg-white/5 text-sm font-bold uppercase tracking-wider text-white/35"
              >
                Coming soon
              </button>
            </div>
          ))}
          <p className="pb-2 text-center text-xs text-white/30">
            Chests and tournaments use game currency only — never real money.
          </p>
        </div>
      )}

      <ChestModal
        open={chestOpen}
        onClose={() => setChestOpen(false)}
        onRoll={roll}
        canAfford={(profile?.coins || 0) >= chestPrice}
      />
    </div>
  );
}

function Section({ title, note, items, profile, handleBuy, handleEquip, busy }) {
  return (
    <section>
      <div className="mb-2 flex items-baseline justify-between">
        <h2 className="font-heading text-xs uppercase tracking-[0.22em] text-white/45">{title}</h2>
        {note && <span className="text-xs text-white/30">{note}</span>}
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