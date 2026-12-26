import { createFileRoute } from "@tanstack/react-router";

export const Route = createFileRoute("/_app/terms")({
  head: () => ({
    meta: [
      { title: "Terms of Service — IMPOSSIBLE 10" },
      { name: "description", content: "The rules of playing IMPOSSIBLE 10 and its tournament." },
    ],
  }),
  component: TermsPage,
});

function TermsPage() {
  return (
    <article className="pb-4 text-[13px] leading-relaxed text-white/60">
      <header className="text-center">
        <p className="text-[10px] font-bold uppercase tracking-[0.3em] text-white/35">Legal</p>
        <h1 className="font-heading mt-1 text-3xl text-white">TERMS</h1>
        <p className="mt-1.5 text-[11px] text-white/35">Last updated: 25 December 2026</p>
      </header>

      <Section title="1. The deal">
        IMPOSSIBLE 10 is a free browser game. Playing is unlimited and free forever — there is no
        energy meter, no waiting timer and no purchase required to keep playing. By playing you agree
        to these terms.
      </Section>

      <Section title="2. Accounts are optional">
        You can play as a guest with just a nickname. Registering an account is optional and lets you
        keep your progress, enter the weekly tournament and win prizes. Keep your password private —
        anything done with your account counts as done by you.
      </Section>

      <Section title="3. Fair play">
        <ul className="mt-2 grid gap-1.5">
          <Item>No bots, scripts, macros, emulators used to automate play, or modified clients.</Item>
          <Item>No exploiting bugs for coins, gems, scores or tournament positions.</Item>
          <Item>No multiple accounts to stack tournament entries or prize positions.</Item>
          <Item>No offensive nicknames. We may rename or remove them.</Item>
        </ul>
        <p className="mt-2">
          We may remove scores or entries, and suspend accounts, when we have good reason to believe
          someone is cheating. Tournaments are checked before prizes are confirmed.
        </p>
      </Section>

      <Section title="4. Tournament and prizes">
        <ul className="mt-2 grid gap-1.5">
          <Item>The tournament resets every Monday at 00:00 UTC.</Item>
          <Item>Your best score of the week counts. Ties are broken by level reached, then by time.</Item>
          <Item>
            Prizes are in-game only: gems, cosmetics and a place in the hall of fame. They have no
            cash value and cannot be exchanged, transferred or refunded.
          </Item>
          <Item>Prizes for a finished week are awarded when you next open the tournament page.</Item>
          <Item>We may change the prize structure for future weeks.</Item>
        </ul>
      </Section>

      <Section title="5. Virtual items">
        Coins, gems, power-ups, skins, frames and effects are virtual items inside the game. They are
        a licence to use them in the game, not property. They have no cash value, cannot be sold or
        traded outside the game, and may be adjusted if the game's economy changes.
      </Section>

      <Section title="6. No real-money payments">
        Premium packs shown in the shop are marked "coming soon" and are disabled. Nothing in the game
        charges real money, and the game never asks for card or bank details.
      </Section>

      <Section title="7. Availability and changes">
        The game is provided "as is". We try to keep it running and fair, but we do not promise it
        will always be available, uninterrupted or bug-free. We may change levels, balance, features
        or these terms; the current version is always on this page.
      </Section>

      <Section title="8. Liability">
        To the extent allowed by law, we are not liable for indirect losses, lost progress or lost
        virtual items. Nothing here limits rights you have under mandatory consumer law.
      </Section>

      <Section title="9. Your data">
        How we handle your email and gameplay data is described in the Privacy Policy. You can delete
        your game data yourself from Settings at any time.
      </Section>

      <Section title="10. Contact">
        Questions about these terms, a prize or a deleted score? Reach the app owner through the app's
        settings page and we will look at it.
      </Section>

      <p className="mt-6 rounded-xl border border-white/10 bg-white/[0.03] p-3 text-[11px] text-white/40">
        Only about 1% beat Level 10. That is the whole point.
      </p>
    </article>
  );
}

function Section({ title, children }) {
  return (
    <section className="mt-5">
      <h2 className="font-heading text-sm uppercase tracking-[0.16em] text-white">{title}</h2>
      <div className="mt-1.5">{children}</div>
    </section>
  );
}

function Item({ children }) {
  return (
    <li className="flex gap-2">
      <span className="mt-0.5 shrink-0 text-emerald-400/70">•</span>
      <span className="min-w-0">{children}</span>
    </li>
  );
}

export default TermsPage;