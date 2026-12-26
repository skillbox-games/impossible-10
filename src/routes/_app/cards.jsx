import { createFileRoute } from "@tanstack/react-router";
import { t, useLang } from "@/lib/i18n";
import { CardsSection } from "@/components/game/BattleCards";
import { Mascot } from "@/components/game/Mascot";

export const Route = createFileRoute("/_app/cards")({
  head: () => ({ meta: [{ title: "Battle Cards — IMPOSSIBLE 10" }] }),
  component: CardsPage,
});

function CardsPage() {
  const lang = useLang();
  return (
    <div>
      <header className="text-center">
        <span className="ribbon text-2xl">🎴 {t(lang, "battleCards")}</span>
        <p className="mt-3 text-base font-semibold text-white text-outline-sm">
          Collect boosters, equip 3, and crush the traps!<br />
          Rarer card = stronger power ⭐
        </p>
      </header>
      <div className="mt-4"><Mascot mood="shop" message="A MYTHIC card? In THIS economy? Open a pack and prove me wrong." /></div>
      <div className="mt-5"><CardsSection /></div>
    </div>
  );
}
