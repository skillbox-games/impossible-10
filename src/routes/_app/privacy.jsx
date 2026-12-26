import { createFileRoute } from "@tanstack/react-router";

export const Route = createFileRoute("/_app/privacy")({
  head: () => ({
    meta: [
      { title: "Privacy Policy — IMPOSSIBLE 10" },
      { name: "description", content: "What IMPOSSIBLE 10 collects, why, and how to delete it." },
    ],
  }),
  component: PrivacyPage,
});

function PrivacyPage() {
  return (
    <article className="pb-4 text-[13px] leading-relaxed text-white/60">
      <header className="text-center">
        <p className="text-[10px] font-bold uppercase tracking-[0.3em] text-white/35">Legal</p>
        <h1 className="font-heading mt-1 text-3xl text-white">PRIVACY</h1>
        <p className="mt-1.5 text-[11px] text-white/35">Last updated: 25 December 2026</p>
      </header>

      <Section title="The short version">
        IMPOSSIBLE 10 is a free game. You can play without an account. If you register, we store your
        email so you can sign in and keep your progress. We never sell your data, and we only email
        you about the game if you tick the box that says you want that.
      </Section>

      <Section title="What we collect">
        <ul className="mt-2 grid gap-1.5">
          <Item>
            <b className="text-white/85">Playing as a guest:</b> your nickname and your game stats
            (levels reached, scores, coins, gems, items, daily streak). These are stored in this
            game's database under your nickname and in your browser's local storage.
          </Item>
          <Item>
            <b className="text-white/85">Registering an account:</b> your email address and
            password. Passwords are stored securely hashed by our login provider — we never see
            them. Your game stats are then linked to your account.
          </Item>
          <Item>
            <b className="text-white/85">Automatically:</b> basic technical logs (such as errors and
            request times) needed to run and secure the service.
          </Item>
          <Item>
            <b className="text-white/85">Not collected:</b> no real payments, no card details, no
            address book, no location, no advertising identifiers.
          </Item>
        </ul>
      </Section>

      <Section title="How we use it">
        <ul className="mt-2 grid gap-1.5">
          <Item>To run the game: scores, leaderboards, the weekly tournament and your inventory.</Item>
          <Item>To let you sign in on another device and keep your progress.</Item>
          <Item>
            To email you about updates, new traps and tournaments — <b>only</b> if you ticked the
            opt-in box. Every one of those emails has an unsubscribe link.
          </Item>
          <Item>To detect cheating and keep the tournament fair.</Item>
        </ul>
      </Section>

      <Section title="What we never do">
        We do not sell or rent your data. We do not share it with advertisers. We do not use your
        email for anything except signing in and — with your opt-in — game updates.
      </Section>

      <Section title="Local storage and cookies">
        The game keeps a few things in your browser so it works: your nickname, your best score, and
        whether you opted in to emails. There are no third-party advertising or tracking cookies.
        Clearing your browser data removes these.
      </Section>

      <Section title="Keeping and deleting your data">
        Your game profile stays until you delete it. You can delete it yourself at any time: open
        Settings and tap <b className="text-white/85">Delete my data</b>. That removes your nickname,
        stats, coins, gems and items from this game, and signs you out. If you want your login
        account (email and password) deleted too, ask the app owner — it is removed on request.
      </Section>

      <Section title="Children">
        The game is not directed at children under 13. If you are under the age of digital consent in
        your country, ask a parent or guardian before registering.
      </Section>

      <Section title="Changes">
        If this policy changes, the new version is posted on this page with a new date. Continued
        play after a change means you accept it.
      </Section>

      <p className="mt-6 rounded-xl border border-white/10 bg-white/[0.03] p-3 text-[11px] text-white/40">
        Playing is free and unlimited, with or without an account. Registering is optional.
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

export default PrivacyPage;