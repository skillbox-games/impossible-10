import { useState } from "react";
import { toast } from "sonner";
import { CARDS, CARD_INDEX, PACKS, RARITIES, rollPack } from "@/lib/cards";
import { useProfile } from "@/lib/ProfileContext";
import { cn } from "@/lib/utils";

export function BattleCard({ id, level = 0, equipped, onClick, small }) {
  const card = CARD_INDEX[id]; if (!card) return null;
  const r = RARITIES[card.rarity];
  return (
    <button onClick={onClick} disabled={!onClick}
      className={cn("relative flex flex-col items-center rounded-2xl border-2 bg-gradient-to-b from-white/[0.09] to-white/[0.02] p-3 text-center transition-all",
        onClick && "active:scale-95", equipped && "ring-2 ring-emerald-400")}
      style={{ borderColor: r.color, boxShadow: `0 0 ${small ? 10 : 22}px ${r.glow}` }}>
      <span className={small ? "text-3xl" : "text-5xl"}>{card.emoji}</span>
      <span className="mt-1 text-sm font-black leading-tight text-white">{card.name}</span>
      <span className="text-[11px] font-black uppercase tracking-widest" style={{ color: r.color }}>{r.label}</span>
      {!small && <span className="mt-1 text-xs leading-snug text-white/55">{card.desc}</span>}
      {level > 0 && <span className="mt-1 rounded-full bg-white/10 px-2 py-0.5 text-[11px] font-bold text-white">Lv {level}{level >= 5 ? " MAX" : ""}</span>}
      {equipped && <span className="absolute right-1.5 top-1.5 rounded-full bg-emerald-400 px-1.5 text-[10px] font-black text-black">ON</span>}
    </button>
  );
}

export function CardsSection() {
  const { profile, spend, setPref } = useProfile();
  const [opened, setOpened] = useState([]);
  const [busy, setBusy] = useState(false);
  const owned = profile?.cards || {};
  const equipped = profile?.equipped_cards || [];

  const buyPack = async (pack) => {
    if (!profile || busy) return;
    setBusy(true);
    const ok = await spend(pack.currency === "gems" ? { gems: pack.price } : { coins: pack.price });
    setBusy(false);
    if (!ok) { toast.error(pack.currency === "gems" ? "Not enough gems 💎" : "Not enough coins 🪙"); return; }
    const ids = rollPack(pack);
    const cards = { ...owned };
    ids.forEach((id) => { cards[id] = Math.min(5, (cards[id] || 0) + 1); });
    await setPref("cards", cards);
    setOpened(ids);
    const best = ids.map((id) => CARD_INDEX[id]).sort((a, b) =>
      Object.keys(RARITIES).indexOf(b.rarity) - Object.keys(RARITIES).indexOf(a.rarity))[0];
    toast.success(`Pack opened! Best: ${best.emoji} ${best.name} (${RARITIES[best.rarity].label})`);
  };

  const toggleEquip = async (id) => {
    if (!owned[id]) return;
    let next;
    if (equipped.includes(id)) next = equipped.filter((x) => x !== id);
    else if (equipped.length >= 3) { toast.error("Max 3 cards equipped — tap one to remove it"); return; }
    else next = [...equipped, id];
    await setPref("equipped_cards", next);
  };

  return (
    <div>
      <div className="grid grid-cols-3 gap-2">
        {PACKS.map((p) => (
          <button key={p.id} onClick={() => buyPack(p)} disabled={busy}
            className="rounded-2xl border border-amber-300/40 bg-amber-300/[0.07] p-3 text-center active:scale-95 disabled:opacity-50">
            <span className="block text-3xl">{p.emoji}</span>
            <span className="block text-sm font-black text-white">{p.name}</span>
            <span className="block text-[11px] leading-snug text-white/50">{p.desc}</span>
            <span className="mt-1 block text-base font-black text-amber-300">{p.price} {p.currency === "gems" ? "💎" : "🪙"}</span>
          </button>
        ))}
      </div>
      {opened.length > 0 && (
        <div className="mt-3">
          <p className="mb-2 text-center text-sm font-black uppercase tracking-widest text-amber-300">🎉 You got:</p>
          <div className="grid grid-cols-3 gap-2">
            {opened.map((id, i) => <BattleCard key={i} id={id} level={owned[id]} />)}
          </div>
        </div>
      )}
      <p className="mb-2 mt-5 text-sm font-bold text-white/60">
        Your cards — tap to equip (max 3) · duplicates upgrade level
      </p>
      <div className="grid grid-cols-3 gap-2 sm:grid-cols-5">
        {CARDS.map((c) => (
          <div key={c.id} className={owned[c.id] ? "" : "opacity-30 grayscale"}>
            <BattleCard id={c.id} level={owned[c.id] || 0} equipped={equipped.includes(c.id)}
              onClick={owned[c.id] ? () => toggleEquip(c.id) : undefined} small />
          </div>
        ))}
      </div>
    </div>
  );
}
