import { useEffect } from "react";
import { Link, useRouterState } from "@tanstack/react-router";
import { Home, Map as MapIcon, Settings, ShoppingBag, Swords, Trophy } from "lucide-react";
import { Starfield } from "@/components/layout/Starfield";
import { useProfile } from "@/lib/ProfileContext";
import { frameClass } from "@/lib/economy";
import { cn } from "@/lib/utils";
import { CookieConsent } from "@/components/legal/LegalPages";

const NAV = [
  { to: "/", label: "Home", icon: Home },
  { to: "/map", label: "Map", icon: MapIcon },
  { to: "/shop", label: "Shop", icon: ShoppingBag },
  { to: "/tournament", label: "Tournament", icon: Swords },
  { to: "/leaderboard", label: "Ranks", icon: Trophy },
];

export function AppShell({ children }) {
  const { profile } = useProfile();
  const pathname = useRouterState({ select: (s) => s.location.pathname });

  useEffect(() => {
    const root = document.documentElement;
    root.dataset.skin = profile?.equipped_skin || "neon";
    root.dataset.motion = profile?.animations_on === false ? "off" : "on";
  }, [profile?.equipped_skin, profile?.animations_on]);

  return (
    <div className="relative min-h-screen">
      <Starfield />

      <header className="sticky top-0 z-30 border-b border-white/10 bg-[#0a0714]/80 backdrop-blur-xl">
        <div className="mx-auto flex w-full max-w-md sm:max-w-2xl lg:max-w-4xl items-center gap-2 px-4 py-2.5">
          <Link to="/settings" className="flex min-w-0 items-center gap-2">
            <span
              className={cn(
                "grid h-9 w-9 shrink-0 place-items-center rounded-full bg-white/10 text-base",
                frameClass(profile?.equipped_frame),
              )}
            >
              {profile ? profile.nickname.slice(0, 1).toUpperCase() : "?"}
            </span>
            <span className="min-w-0">
              <span className="block truncate text-xs font-bold text-white">
                {profile ? profile.nickname : "Set nickname"}
              </span>
              <span className="block text-sm uppercase tracking-[0.18em] text-white/35">
                {profile ? `Lvl ${profile.best_level || 0} best` : "no profile"}
              </span>
            </span>
          </Link>

          <div className="ml-auto flex items-center gap-1.5">
            <Pill icon="🪙" value={profile?.coins || 0} tone="text-amber-300" />
            <Pill icon="💎" value={profile?.gems || 0} tone="text-cyan-300" />
            <Link
              to="/settings"
              className="grid h-8 w-8 place-items-center rounded-full border border-white/10 bg-white/5 text-white/60 transition-colors hover:text-white"
              aria-label="Settings"
            >
              <Settings className="h-4 w-4" />
            </Link>
          </div>
        </div>
      </header>

      <main className="mx-auto w-full max-w-md sm:max-w-2xl lg:max-w-4xl px-4 pb-28 pt-5">{children}
        <footer className="mt-10 border-t border-white/10 pt-4 text-center text-sm leading-loose text-white/40">
          <div className="flex flex-wrap justify-center gap-x-3">
            <Link to="/privacy" className="hover:text-emerald-300">Privacy</Link>
            <Link to="/terms" className="hover:text-emerald-300">Terms</Link>
            <Link to="/cookies" className="hover:text-emerald-300">Cookies</Link>
            <Link to="/deletion" className="hover:text-emerald-300">Delete account</Link>
            <Link to="/contact" className="hover:text-emerald-300">Contact</Link>
          </div>
          <p>IMPOSSIBLE 10 · v4.2 · skillbox@muse.ai</p>
        </footer>
      </main>
      <CookieConsent />

      <nav
        className="fixed bottom-0 left-1/2 z-30 w-full max-w-md sm:max-w-2xl lg:max-w-4xl -translate-x-1/2 border-t border-white/10 bg-[#0a0714]/92 backdrop-blur-xl"
        style={{ paddingBottom: "max(8px, env(safe-area-inset-bottom, 0px))" }}
      >
        <div className="mx-auto flex w-full max-w-md sm:max-w-2xl lg:max-w-4xl items-stretch justify-between px-2 pt-1.5">
          {NAV.map((item) => {
            const active = pathname === item.to;
            const Icon = item.icon;
            return (
              <Link
                key={item.to}
                to={item.to}
                className={cn(
                  "flex flex-1 flex-col items-center gap-0.5 rounded-xl px-1 py-1.5 transition-colors",
                  active ? "text-emerald-300" : "text-white/40 hover:text-white/70",
                )}
              >
                <Icon className={cn("h-5 w-5", active && "drop-shadow-[0_0_8px_rgba(0,255,190,0.8)]")} />
                <span className="text-xs font-bold uppercase tracking-[0.1em]">{item.label}</span>
              </Link>
            );
          })}
        </div>
      </nav>
    </div>
  );
}

function Pill({ icon, value, tone }) {
  return (
    <span className="flex items-center gap-1 rounded-full border border-white/10 bg-white/[0.06] px-2 py-1">
      <span className="text-sm leading-none">{icon}</span>
      <span className={cn("text-sm font-bold tabular-nums leading-none", tone)}>
        {Number(value || 0).toLocaleString("en-US")}
      </span>
    </span>
  );
}

export default AppShell;