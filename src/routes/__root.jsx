import { useEffect, useRef } from "react";
import { Outlet, createRootRoute } from "@tanstack/react-router";
import { toast } from "sonner";
import { DefaultCatchBoundary } from "@/components/DefaultCatchBoundary";
import { NotFound } from "@/components/NotFound";
import { Toaster } from "@/components/ui/sonner";
import { AuthProvider } from "@/lib/AuthContext";
import { OfflineBanner } from "@/components/game/PwaPrompt";
import { MaintenanceGate } from "@/components/game/MaintenanceGate";
import { EventOverlay } from "@/components/game/SaturdayEvent";
import { PresenceTracker } from "@/components/game/PresenceTracker";
import { ProfileProvider } from "@/lib/ProfileContext";
import { APP_VERSION } from "@/lib/version";
import { IS_PORTAL } from "@/lib/portal";
import { getLang } from "@/lib/i18n";
import { t4 } from "@/lib/i18n4";

// v37 update check: a long-lived tab (installed PWA, pinned tab) can sit
// on an old bundle for days. On focus / becoming visible, compare the
// deployed version.json with this bundle and offer a one-tap update —
// but never mid-run (#/play), where a reload would kill the run. The
// check is throttled and each new version is offered only once.
function VersionCheck() {
  const lastCheck = useRef(0);
  const offered = useRef("");
  useEffect(() => {
    if (IS_PORTAL) return undefined; // no version.json / update toast on portal
    const check = async () => {
      if (window.location.hash.startsWith("#/play")) return; // not mid-run
      const now = Date.now();
      if (now - lastCheck.current < 60000) return;
      lastCheck.current = now;
      try {
        const res = await fetch(`${import.meta.env.BASE_URL}version.json?t=${now}`, { cache: "no-store" });
        if (!res.ok) return;
        const data = await res.json();
        const v = String(data?.version || "");
        if (!v || v === APP_VERSION || offered.current === v) return;
        offered.current = v;
        toast(t4(getLang() || "en", "update_ready"), {
          id: "tt-update",
          duration: 12000,
          action: {
            label: "↻",
            onClick: () => {
              try {
                const u = new URL(window.location.href);
                u.searchParams.set("v", String(Date.now()));
                window.location.replace(u.toString());
              } catch { window.location.reload(); }
            },
          },
        });
      } catch { /* offline / no version.json yet: stay silent */ }
    };
    const onFocus = () => check();
    const onVis = () => { if (document.visibilityState === "visible") check(); };
    window.addEventListener("focus", onFocus);
    document.addEventListener("visibilitychange", onVis);
    window.addEventListener("hashchange", onFocus);
    return () => {
      window.removeEventListener("focus", onFocus);
      document.removeEventListener("visibilitychange", onVis);
      window.removeEventListener("hashchange", onFocus);
    };
  }, []);
  return null;
}

export const Route = createRootRoute({
  errorComponent: DefaultCatchBoundary,
  notFoundComponent: () => <NotFound />,
  component: () => (
    <AuthProvider><ProfileProvider><OfflineBanner /><PresenceTracker /><VersionCheck /><MaintenanceGate><Outlet /><EventOverlay /></MaintenanceGate><Toaster position="top-center" /></ProfileProvider></AuthProvider>
  ),
});
