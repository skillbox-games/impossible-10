import React from "react";
import ReactDOM from "react-dom/client";
import { RouterProvider, createRouter, createHashHistory } from "@tanstack/react-router";
import { routeTree } from "./routeTree.gen";
import "./index.css";
import { applyA11yPrefs } from "./lib/a11y";
applyA11yPrefs();
// v12.0 cache recovery: kill any stale SW/caches from older builds
try { navigator.serviceWorker?.getRegistrations?.().then((rs) => rs.forEach((r) => r.unregister())); } catch { /* ignore */ }
try { window.caches?.keys?.().then((ks) => ks.forEach((k) => caches.delete(k))); } catch { /* ignore */ }
// Stale-cache chunk recovery: if a dynamically imported module 404s
// (old cached page after a deploy), reload once with a cache-bust param
// instead of showing an error screen.
function reloadForStaleChunk(key) {
  try {
    const guard = "tt_chunk_reload_" + key;
    if (sessionStorage.getItem(guard)) return;
    sessionStorage.setItem(guard, "1");
    const u = new URL(window.location.href);
    u.searchParams.set("v", String(Date.now()));
    window.location.replace(u.toString());
  } catch { /* ignore */ }
}
// Capture the PWA install prompt as early as possible: it can fire
// before the home route (the only place showing the install card)
// mounts, and a missed event means no install button at all.
window.addEventListener("beforeinstallprompt", (e) => { e.preventDefault(); window.__ttInstallEvt = e; });
window.addEventListener("vite:preloadError", (e) => { e.preventDefault(); reloadForStaleChunk("preload"); });
window.addEventListener("unhandledrejection", (e) => {
  const msg = String(e?.reason?.message || e?.reason || "");
  if (/dynamically imported module|ChunkLoadError|Importing a module script failed/i.test(msg)) reloadForStaleChunk("chunk");
});
const router = createRouter({ routeTree, history: createHashHistory(), defaultPreload: "intent" });
ReactDOM.createRoot(document.getElementById("root")).render(
  <React.StrictMode><RouterProvider router={router}/></React.StrictMode>
);
