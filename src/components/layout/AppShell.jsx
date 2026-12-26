import { useEffect, useState } from "react";
import { Link, useRouterState } from "@tanstack/react-router";
import { Layers, Play, Settings, ShoppingBag, Trophy, Users } from "lucide-react";
import { useProfile } from "@/lib/ProfileContext";
import { cn } from "@/lib/utils";
import { CookieConsent } from "@/components/legal/LegalPages";
import { leagueFor } from "@/lib/tournaments";
import { applyDir, getLang, t, useLang } from "@/lib/i18n";
import { t2 } from "@/lib/i18n2";
import { t4 } from "@/lib/i18n4";
import { prefersReducedMotion, setLargeText } from "@/lib/a11y";
import { LanguageGate } from "@/components/game/LanguagePicker";
import { supabase } from "@/lib/supabase";
import { APP_VERSION } from "@/lib/version";

// Center PLAY already goes home, so the first tab is a dedicated
// Tournaments tab instead of a duplicate Home tab.
const NAV = [
  { to: "/tournament", label: "tournament", icon: Trophy, bg: "linear-gradient(180deg,#d97706,#be185d)" },
  { to: "/cards", label: "cards", icon: Layers, bg: "linear-gradient(180deg,#ec4899,#be185d)" },
  { to: "/friends", label: "team", icon: Users, bg: "linear-gradient(180deg,#8b5cf6,#6d28d9)" },
  { to: "/shop", label: "shop", icon: ShoppingBag, bg: "linear-gradient(180deg,#d97706,#b45309)" },
];

export function AppShell({ children }) {
  const { profile } = useProfile();
  const lang = useLang();
  useEffect(() => { applyDir(getLang() || "en"); }, [lang]);
  // Private visit counter (owner-only stats in Supabase, never shown in game).
  useEffect(() => {
    try {
      if (window.sessionStorage.getItem("tt10_visit")) return;
      // Only mark counted on success — supabase-js resolves with {error}
      // instead of rejecting, so a failed insert must not block retry.
      supabase.from("page_views").insert({}).then(({ error }) => {
        if (error) { console.error("visit count failed", error); return; }
        try { window.sessionStorage.setItem("tt10_visit", "1"); } catch { /* ignore */ }
      }, (e) => console.error("visit count failed", e));
    } catch { /* ignore */ }
  }, []);
  const pathname = useRouterState({ select: (s) => s.location.pathname });
  const ownedCards = Object.keys(profile?.cards || {}).length;
  const wheelReady = (() => {
    const last = Date.parse(profile?.wheel_last_at || "");
    return !!profile && (!Number.isFinite(last) || Date.now() - last >= 86400000);
  })();

  const [online, setOnline] = useState(true);
  useEffect(() => {
    const update = () => setOnline(navigator.onLine);
    update();
    window.addEventListener("online", update);
    window.addEventListener("offline", update);
    return () => { window.removeEventListener("online", update); window.removeEventListener("offline", update); };
  }, []);

  useEffect(() => {
    const root = document.documentElement;
    root.dataset.skin = profile?.equipped_skin || "neon";
    root.dataset.motion = profile?.animations_on === false || prefersReducedMotion() ? "off" : "on";
    if (profile?.large_text === true) setLargeText(true);
  }, [profile?.equipped_skin, profile?.animations_on, profile?.large_text]);

  return (
    <div className="relative min-h-screen">
      <button type="button" onClick={() => document.getElementById("tt-main")?.focus()}
        className="sr-only focus:not-sr-only focus:absolute focus:left-3 focus:top-3 focus:z-50 focus:rounded-full focus:bg-white focus:px-4 focus:py-2 focus:font-black focus:text-indigo-950">
        {t4(lang, "a11y_skip")}
      </button>
      <LanguageGate />
      {!online && (
        <div role="alert" className="sticky top-0 z-40 bg-rose-600 px-3 py-2 text-center text-sm font-black text-white">
          {t2(lang, "offline")}
        </div>
      )}
      {/* top bar */}
      <header className="sticky top-0 z-30 px-3 pt-2.5">
        <div className="mx-auto flex w-full max-w-md items-center gap-2 sm:max-w-2xl lg:max-w-4xl">
          <Link to="/settings" className="flex min-h-12 min-w-0 flex-1 items-center gap-2 rounded-full border-[3px] border-white bg-indigo-950/55 py-1 pl-1 pr-3 shadow-[0_4px_0_rgba(0,0,0,.3)] backdrop-blur">
            <span className="relative grid h-10 w-10 shrink-0 place-items-center rounded-full border-2 border-white bg-gradient-to-b from-amber-300 to-orange-500 text-lg">
              {profile ? "🦊" : "❓"}
              <span className="absolute -bottom-1.5 -right-1.5 grid h-5 min-w-5 place-items-center rounded-full border-2 border-white bg-emerald-700 px-0.5 text-[10px] font-black text-white">
                {profile?.best_level || 0}
              </span>
            </span>
            <span className="min-w-0">
              <span className="font-heading block truncate text-sm font-extrabold leading-tight text-white text-outline-sm">
                {profile ? profile.nickname : t2(lang, "guest")}
              </span>
              <span className="block truncate text-[11px] font-bold leading-tight text-amber-300">
                {profile ? `${leagueFor(profile.trophies || 0).emoji} ${t2(lang, "league_" + leagueFor(profile.trophies || 0).id)} · ${t2(lang, "mapN", { n: profile.current_map || 1 })}` : t2(lang, "tapPlay")}
              </span>
            </span>
          </Link>

          <div className="ml-auto flex shrink-0 items-center gap-1.5">
            <Pill icon="🪙" label={t2(lang, "coins")} value={profile?.coins || 0} />
            <Pill icon="💎" label={t2(lang, "gems")} value={profile?.gems || 0} />
            <span className="max-[430px]:hidden"><Pill icon="🏆" label="🏆" value={profile?.trophies || 0} /></span>
            <Link to="/settings" aria-label={t(lang, "settings")}
              className="grid h-11 w-11 shrink-0 place-items-center rounded-full border-[3px] border-white bg-indigo-950/55 text-white shadow-[0_4px_0_rgba(0,0,0,.3)] backdrop-blur active:translate-y-0.5">
              <Settings className="h-5 w-5" />
            </Link>
          </div>
        </div>
      </header>

      <main id="tt-main" tabIndex={-1} className="mx-auto w-full max-w-md px-4 pb-32 pt-4 outline-none sm:max-w-2xl lg:max-w-4xl">
        {children}
        <footer className="mt-10 rounded-3xl border-2 border-white/25 bg-indigo-950/60 px-3 pb-2 pt-3 text-center text-sm font-semibold leading-loose text-white/90">
          <div className="flex flex-wrap justify-center gap-x-3">
            <Link to="/privacy" className="hover:text-amber-300">{t2(lang, "privacy")}</Link>
            <Link to="/terms" className="hover:text-amber-300">{t2(lang, "terms")}</Link>
            <Link to="/cookies" className="hover:text-amber-300">{t2(lang, "cookies")}</Link>
            <Link to="/deletion" className="hover:text-amber-300">{t2(lang, "deleteAccount")}</Link>
            <Link to="/contact" className="hover:text-amber-300">{t2(lang, "contact")}</Link>
            <Link to="/accessibility" className="hover:text-amber-300">{t4(lang, "a11y_statement")}</Link>
          </div>
          <p>TRAP TOWN 10 · {APP_VERSION} · <a href="mailto:skillbox@muse.ai" className="underline hover:text-amber-300">skillbox@muse.ai</a></p>
        </footer>
      </main>
      <CookieConsent />

      {/* bottom nav */}
      <nav aria-label="TRAP TOWN 10" className="fixed bottom-0 left-1/2 z-30 w-full max-w-md -translate-x-1/2 px-3 sm:max-w-2xl lg:max-w-4xl"
        style={{ paddingBottom: "max(10px, env(safe-area-inset-bottom, 0px))" }}>
        <div className="relative mx-auto flex items-end justify-between rounded-[26px] border-[3px] border-white bg-indigo-950/70 px-2 pb-2 pt-2 shadow-[0_8px_0_rgba(30,27,75,.6),0_20px_36px_rgba(0,0,0,.4)] backdrop-blur-xl">
          {NAV.slice(0, 2).map((item) => <NavItem key={item.to} item={item} active={pathname === item.to}
            badge={item.to === "/cards" && ownedCards > 0 ? ownedCards : null} />)}
          <Link to="/" aria-label={t2(lang, "playCaps")}
            className="btn-3d btn-green animate-play -mt-9 h-[74px] w-[74px] shrink-0 !rounded-full">
            <span className="flex flex-col items-center leading-none">
              <Play className="h-8 w-8 fill-white" />
              <span className="text-[11px] font-black tracking-wide">{t2(lang, "playCaps")}</span>
            </span>
            {wheelReady && <span className="badge-dot">!</span>}
          </Link>
          {NAV.slice(2).map((item) => <NavItem key={item.to} item={item} active={pathname === item.to} />)}
        </div>
      </nav>
    </div>
  );
}

function NavItem({ item, active, badge }) {
  const lang = useLang();
  const Icon = item.icon;
  return (
    <Link to={item.to} aria-current={active ? "page" : undefined}
      className={cn("relative flex min-h-14 min-w-0 flex-1 flex-col items-center justify-center gap-1 rounded-2xl px-1 py-1 transition-transform active:scale-95", active && "-translate-y-1")}>
      <span className={cn("relative grid h-11 w-11 place-items-center rounded-2xl border-[2.5px] border-white text-white shadow-[0_4px_0_rgba(0,0,0,.3)]", active && "ring-4 ring-amber-300")}
        style={{ background: item.bg }}>
        <Icon className="h-6 w-6" />
        {badge != null && <span className="badge-dot">{badge}</span>}
      </span>
      <span className={cn("font-heading max-w-full truncate text-xs font-extrabold text-white text-outline-sm", active && "text-amber-300")}>
        {t(lang, item.label)}
      </span>
    </Link>
  );
}

function Pill({ icon, label, value }) {
  return (
    <Link to="/shop" aria-label={`${label}: ${Number(value || 0).toLocaleString("en-US")}`} className="flex min-h-11 shrink-0 items-center gap-1 rounded-full border-[3px] border-white bg-indigo-950/55 py-1.5 pl-2.5 pr-1.5 shadow-[0_4px_0_rgba(0,0,0,.3)] backdrop-blur active:translate-y-0.5">
      <span className="text-base leading-none">{icon}</span>
      <span className="font-heading text-sm font-extrabold tabular-nums leading-none text-white text-outline-sm">
        {Number(value || 0).toLocaleString("en-US")}
      </span>
      <span className="grid h-5 w-5 place-items-center rounded-full bg-emerald-700 text-sm font-black leading-none text-white">+</span>
    </Link>
  );
}

export default AppShell;
