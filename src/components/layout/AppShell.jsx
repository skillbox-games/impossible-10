import { useEffect, useState } from "react";
import { Link, useRouterState } from "@tanstack/react-router";
import { Layers, Map as MapIcon, Play, Settings, ShoppingBag, Trophy, Users } from "lucide-react";
import { IS_PORTAL } from "@/lib/portal";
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
import { detectCountryCode } from "@/lib/country";
import { visitorHash, visitPayloads } from "@/lib/visitor";
import { APP_VERSION } from "@/lib/version";
import { SKINS, frameClass, isOwned } from "@/lib/economy";
import { tEvent } from "@/lib/saturdayEvent";

// Avatar disc per equipped theme skin (mirrors the [data-skin] palettes).
const SKIN_BG = {
  neon: "linear-gradient(180deg,#a855f7,#047857)",
  synthwave: "linear-gradient(180deg,#ec4899,#2563eb)",
  toxic: "linear-gradient(180deg,#65a30d,#7c3aed)",
  ice: "linear-gradient(180deg,#38bdf8,#1d4ed8)",
  gold: "linear-gradient(180deg,#f59e0b,#ea580c)",
  champion: "linear-gradient(180deg,#eab308,#c026d3)",
  party: "linear-gradient(180deg,#ec4899,#06b6d4)",
};

// Center green PLAY goes to the home screen (owner 27.12); the big
// PLAY NOW button on home is what actually starts a run.
const NAV = IS_PORTAL
  ? [ // Portal: no tournaments / friends+chat (account-backed). Local modes only.
      { to: "/map", label: "map", icon: MapIcon, bg: "linear-gradient(180deg,#d97706,#be185d)" },
      { to: "/cards", label: "cards", icon: Layers, bg: "linear-gradient(180deg,#ec4899,#be185d)" },
      { to: "/leaderboard", label: "ranks", icon: Trophy, bg: "linear-gradient(180deg,#8b5cf6,#6d28d9)" },
      { to: "/shop", label: "shop", icon: ShoppingBag, bg: "linear-gradient(180deg,#d97706,#b45309)" },
    ]
  : [
      { to: "/tournament", label: "tournament", icon: Trophy, bg: "linear-gradient(180deg,#d97706,#be185d)" },
      { to: "/cards", label: "cards", icon: Layers, bg: "linear-gradient(180deg,#ec4899,#be185d)" },
      { to: "/friends", label: "team", icon: Users, bg: "linear-gradient(180deg,#8b5cf6,#6d28d9)" },
      { to: "/shop", label: "shop", icon: ShoppingBag, bg: "linear-gradient(180deg,#d97706,#b45309)" },
    ];

// Guards the async visit insert against a remount double-counting
// before sessionStorage is marked (reset on failure so a later
// mount can retry).
let visitCountStarted = false;

export function AppShell({ children }) {
  const { profile, equip } = useProfile();
  const lang = useLang();
  const [skinOpen, setSkinOpen] = useState(false);
  const equippedSkin = SKINS.find((s) => s.id === (profile?.equipped_skin || "neon")) || SKINS[0];
  const skinName = (skin) => skin.id === "party" ? tEvent(lang, "skinName") : (() => { const v = t(lang, "item_" + skin.id); return v === "item_" + skin.id ? skin.name : v; })();
  useEffect(() => {
    if (!skinOpen) return undefined;
    const onKey = (e) => { if (e.key === "Escape") setSkinOpen(false); };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [skinOpen]);
  useEffect(() => { applyDir(getLang() || "en"); }, [lang]);
  // Private visit counter (owner-only stats in Supabase, never shown in
  // game): once per browser session, store only a two-letter country
  // code, a SHA-256 hash of the on-device random id (for unique-visitor
  // counting; the raw id never leaves the browser) + server timestamp —
  // never an IP, nickname or email. The geo lookup fails silent
  // (timezone/language guess, else unknown), and if a column is not
  // migrated yet the insert retries with fewer fields, so the visit
  // still counts (see visitPayloads).
  useEffect(() => {
    if (IS_PORTAL) return; // no visit counter / ipwho / Supabase on portal
    if (visitCountStarted) return;
    visitCountStarted = true;
    (async () => {
      try {
        if (window.sessionStorage.getItem("tt10_visit")) return;
        const [country, hash] = await Promise.all([detectCountryCode(), visitorHash()]);
        // Only mark counted on success — supabase-js resolves with
        // {error} instead of rejecting, so failure must not block retry.
        let error = null;
        for (const payload of visitPayloads(country, hash)) {
          ({ error } = await supabase.from("page_views").insert(payload));
          if (!error) break;
        }
        if (!error) {
          try { window.sessionStorage.setItem("tt10_visit", "1"); } catch { /* ignore */ }
        } else {
          visitCountStarted = false;
        }
      } catch { visitCountStarted = false; /* fail silent */ }
    })();
  }, []);
  const pathname = useRouterState({ select: (s) => s.location.pathname });
  useEffect(() => { setSkinOpen(false); }, [pathname]);
  const ownedCards = Object.keys(profile?.cards || {}).length;
  const wheelReady = (() => {
    const last = Date.parse(profile?.wheel_last_at || "");
    return !!profile && (!Number.isFinite(last) || Date.now() - last >= 86400000);
  })();

  useEffect(() => {
    const root = document.documentElement;
    root.dataset.skin = profile?.equipped_skin || "neon";
    root.dataset.motion = profile?.animations_on === false || prefersReducedMotion() ? "off" : "on";
    if (profile?.large_text === true) setLargeText(true);
  }, [profile?.equipped_skin, profile?.animations_on, profile?.large_text]);

  return (
    <div className="relative min-h-screen">
      <button type="button" onClick={() => document.getElementById("tt-main")?.focus()}
        className="sr-only focus:not-sr-only focus:absolute focus:start-3 focus:top-3 focus:z-50 focus:rounded-full focus:bg-white focus:px-4 focus:py-2 focus:font-black focus:text-indigo-950">
        {t4(lang, "a11y_skip")}
      </button>
      <LanguageGate />
  {/* Offline banner lives in __root (OfflineBanner) so /play gets it too. */}
      {/* Top bar — logical (start/end) layout only: physical margins/padding
          pushed the profile off the inline-start edge in RTL (he/ar),
          clipping the avatar and squeezing the map label to nothing.
          Mobile: profile+settings row, currencies wrap to their own
          full-width row; one row again from sm up. The map chip is
          shrink-0/nowrap so "מפה 1" can never truncate away. */}
      <header className="sticky top-0 z-30 px-2.5 pt-2.5 sm:px-3">
        <div className="relative mx-auto grid w-full max-w-md grid-cols-[minmax(0,1fr)_auto] items-center gap-1.5 sm:max-w-2xl sm:grid-cols-[minmax(0,1fr)_auto_auto] lg:max-w-4xl">
          <div className="flex min-h-12 min-w-0 items-center gap-2 rounded-full border-[3px] border-white bg-indigo-950/55 py-1 pe-3 ps-1 shadow-[0_4px_0_rgba(0,0,0,.3)] backdrop-blur">
            <button type="button" onClick={() => setSkinOpen((v) => !v)}
              aria-haspopup="dialog" aria-expanded={skinOpen}
              aria-label={`${t(lang, "shop_themes")}: ${skinName(equippedSkin)}`}
              className={cn("relative grid h-11 w-11 shrink-0 place-items-center rounded-full border-2 border-white text-lg transition-transform active:scale-95", frameClass(profile?.equipped_frame))}
              style={{ background: SKIN_BG[equippedSkin.id] || SKIN_BG.neon }}>
              <span aria-hidden="true">{profile ? "🦊" : "❓"}</span>
              <span aria-hidden="true" className="absolute -bottom-1.5 -end-1.5 grid h-5 min-w-5 place-items-center rounded-full border-2 border-white bg-emerald-700 px-0.5 text-[10px] font-black text-white">
                {profile?.best_level || 0}
              </span>
              <span aria-hidden="true" className="absolute -top-1.5 -end-1.5 grid h-5 w-5 place-items-center rounded-full border-2 border-white bg-pink-600 text-[10px] leading-none">🎨</span>
            </button>
            <Link to="/settings" className="min-w-0 flex-1">
              <span className="font-heading block truncate text-sm font-extrabold leading-tight text-white text-outline-sm">
                {profile ? profile.nickname : t2(lang, "guest")}
              </span>
              <span className="flex min-w-0 items-center gap-1 text-[11px] font-bold leading-tight text-amber-300">
                <span className="min-w-0 truncate">
                  {profile ? `${leagueFor(profile.trophies || 0).emoji} ${t2(lang, "league_" + leagueFor(profile.trophies || 0).id)}` : t2(lang, "tapPlay")}
                </span>
                <span className="shrink-0 whitespace-nowrap rounded-full bg-white/15 px-1.5 py-px font-black text-white">
                  🗺️ {t2(lang, "mapN", { n: profile?.current_map || 1 })}
                </span>
              </span>
            </Link>
          </div>

          <Link to="/settings" aria-label={t(lang, "settings")}
            className="grid h-11 w-11 shrink-0 place-items-center rounded-full border-[3px] border-white bg-indigo-950/55 text-white shadow-[0_4px_0_rgba(0,0,0,.3)] backdrop-blur active:translate-y-0.5 sm:col-start-3 sm:row-start-1">
            <Settings className="h-5 w-5" />
          </Link>

          <div className="col-span-2 flex min-w-0 items-center gap-1.5 sm:col-span-1 sm:col-start-2 sm:row-start-1">
            <Pill icon="🪙" label={t2(lang, "coins")} value={profile?.coins || 0} />
            <Pill icon="💎" label={t2(lang, "gems")} value={profile?.gems || 0} />
            <Pill icon="🏆" label="🏆" value={profile?.trophies || 0} />
          </div>

          {skinOpen && (
            <>
              <button type="button" tabIndex={-1} aria-hidden="true"
                onClick={() => setSkinOpen(false)}
                className="fixed inset-0 z-30 cursor-default bg-black/35" />
              <div role="dialog" aria-label={t(lang, "shop_themes")}
                className="absolute start-0 top-full z-40 mt-2 w-[min(320px,calc(100vw-20px))] rounded-3xl border-[3px] border-white bg-indigo-950/95 p-3 shadow-[0_8px_0_rgba(30,27,75,.6),0_20px_36px_rgba(0,0,0,.45)] backdrop-blur-xl">
                <div className="flex items-center justify-between gap-2">
                  <p className="font-heading min-w-0 truncate text-base font-extrabold text-white text-outline-sm">
                    🎨 {t(lang, "shop_themes")}
                  </p>
                  <button type="button" onClick={() => setSkinOpen(false)}
                    aria-label={t(lang, "closeBtn")}
                    className="grid h-11 w-11 shrink-0 place-items-center rounded-full border-2 border-white bg-white/10 font-black text-white active:scale-95">
                    ✕
                  </button>
                </div>
                <div className="mt-2 grid grid-cols-3 gap-2">
                  {SKINS.map((skin) => {
                    const owned = !!profile && (skin.starter || isOwned(profile, skin));
                    const equipped = equippedSkin.id === skin.id;
                    const inner = (
                      <>
                        <span aria-hidden="true" className="relative grid h-12 w-12 place-items-center rounded-full border-2 border-white text-xl"
                          style={{ background: SKIN_BG[skin.id] || SKIN_BG.neon }}>
                          🦊
                          {equipped && <span className="absolute -bottom-1 -end-1 grid h-5 w-5 place-items-center rounded-full border-2 border-white bg-emerald-600 text-[10px] font-black text-white">✓</span>}
                          {!owned && !equipped && <span className="absolute -bottom-1 -end-1 grid h-5 w-5 place-items-center rounded-full border-2 border-white bg-indigo-900 text-[10px]">🔒</span>}
                        </span>
                        <span className="block w-full truncate text-[11px] font-black leading-tight text-white">{skinName(skin)}</span>
                        <span className="block text-[10px] font-bold leading-tight text-amber-300">
                          {equipped ? t(lang, "shop_equippedBtn")
                            : owned ? t(lang, "shop_equip")
                            : skin.price != null ? `${skin.price.toLocaleString("en-US")} ${skin.currency === "gems" ? "💎" : "🪙"}`
                            : skin.chestOnly ? "🎁" : "🏆"}
                        </span>
                      </>
                    );
                    const cls = cn("flex min-h-[92px] min-w-0 flex-col items-center justify-center gap-1 rounded-2xl border-2 px-1 py-2 text-center active:scale-95",
                      equipped ? "border-emerald-300 bg-emerald-500/25" : "border-white/35 bg-white/[0.07]");
                    return owned ? (
                      <button key={skin.id} type="button" aria-pressed={equipped}
                        aria-label={`${skinName(skin)} — ${equipped ? t(lang, "shop_equippedBtn") : t(lang, "shop_equip")}`}
                        onClick={() => { equip(skin); setSkinOpen(false); }}
                        className={cls}>
                        {inner}
                      </button>
                    ) : (
                      <Link key={skin.id} to="/shop" onClick={() => setSkinOpen(false)}
                        aria-label={skinName(skin)} className={cls}>
                        {inner}
                      </Link>
                    );
                  })}
                </div>
              </div>
            </>
          )}
        </div>
      </header>

      <main id="tt-main" tabIndex={-1} className="mx-auto w-full max-w-md px-4 pb-32 pt-4 outline-none sm:max-w-2xl lg:max-w-4xl">
        {children}
        <footer className="mt-10 rounded-3xl border-2 border-white/25 bg-indigo-950/60 px-3 pb-2 pt-3 text-center text-sm font-semibold leading-loose text-white/90">
          {IS_PORTAL ? (
            <p>TRAP TOWN 10 · {APP_VERSION}</p>
          ) : (
            <>
              <div className="flex flex-wrap justify-center gap-x-3">
                <Link to="/about" className="hover:text-amber-300">{t2(lang, "about")}</Link>
                <Link to="/how-to-play" className="hover:text-amber-300">{t2(lang, "howToPlay")}</Link>
                <Link to="/privacy" className="hover:text-amber-300">{t2(lang, "privacy")}</Link>
                <Link to="/terms" className="hover:text-amber-300">{t2(lang, "terms")}</Link>
                <Link to="/cookies" className="hover:text-amber-300">{t2(lang, "cookies")}</Link>
                <Link to="/deletion" className="hover:text-amber-300">{t2(lang, "deleteAccount")}</Link>
                <Link to="/contact" className="hover:text-amber-300">{t2(lang, "contact")}</Link>
                <Link to="/accessibility" className="hover:text-amber-300">{t4(lang, "a11y_statement")}</Link>
              </div>
              <p>TRAP TOWN 10 · {APP_VERSION} · <a href="mailto:skillbox@muse.ai" className="underline hover:text-amber-300">skillbox@muse.ai</a></p>
            </>
          )}
        </footer>
      </main>
      <CookieConsent />

      {/* bottom nav */}
      <nav aria-label="TRAP TOWN 10" className="fixed bottom-0 left-1/2 z-30 w-full max-w-md -translate-x-1/2 px-3 sm:max-w-2xl lg:max-w-4xl"
        style={{ paddingBottom: "max(10px, env(safe-area-inset-bottom, 0px))" }}>
        <div className="relative mx-auto flex items-end justify-between rounded-[26px] border-[3px] border-white bg-indigo-950/70 px-2 pb-2 pt-2 shadow-[0_8px_0_rgba(30,27,75,.6),0_20px_36px_rgba(0,0,0,.4)] backdrop-blur-xl">
          {NAV.slice(0, 2).map((item) => <NavItem key={item.to} item={item} active={pathname === item.to}
            badge={item.to === "/cards" && ownedCards > 0 ? ownedCards : null} />)}
          <Link to="/" aria-label={t(lang, "home")} aria-current={pathname === "/" ? "page" : undefined}
            className="btn-3d btn-green animate-play relative -mt-9 h-[74px] w-[74px] shrink-0 !rounded-full">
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
    <Link to="/shop" aria-label={`${label}: ${Number(value || 0).toLocaleString("en-US")}`} className="flex min-h-11 min-w-0 flex-1 items-center justify-center gap-1 rounded-full border-[3px] border-white bg-indigo-950/55 py-1.5 pe-1.5 ps-2.5 shadow-[0_4px_0_rgba(0,0,0,.3)] backdrop-blur active:translate-y-0.5 sm:flex-none">
      <span aria-hidden="true" className="shrink-0 text-base leading-none">{icon}</span>
      <span className="font-heading min-w-0 truncate text-sm font-extrabold tabular-nums leading-none text-white text-outline-sm">
        {Number(value || 0).toLocaleString("en-US")}
      </span>
      <span aria-hidden="true" className="grid h-5 w-5 shrink-0 place-items-center rounded-full bg-emerald-700 text-sm font-black leading-none text-white">+</span>
    </Link>
  );
}

export default AppShell;
