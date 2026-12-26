// Stale-cache chunk recovery, loaded before the app bundle.
// If a dynamically imported module 404s (cached page after a deploy),
// reload once with a cache-bust param instead of an error screen.
(function () {
  function reloadOnce(key) {
    try {
      var guard = "tt_chunk_reload_" + key;
      if (sessionStorage.getItem(guard)) return;
      sessionStorage.setItem(guard, "1");
      var u = new URL(location.href);
      u.searchParams.set("v", String(Date.now()));
      location.replace(u.toString());
    } catch (e) { /* ignore */ }
  }
  window.addEventListener("vite:preloadError", function (e) {
    e.preventDefault();
    reloadOnce("preload");
  });
  window.addEventListener("error", function (e) {
    var m = String((e && e.message) || "");
    if (/dynamically imported module|ChunkLoadError|Importing a module script failed/i.test(m)) {
      reloadOnce(m.slice(0, 80));
    }
  }, true);
  window.addEventListener("unhandledrejection", function (e) {
    var m = String((e && e.reason && e.reason.message) || (e && e.reason) || "");
    if (/dynamically imported module|Failed to fetch|ChunkLoadError/i.test(m)) {
      reloadOnce(m.slice(0, 80));
    }
  });
})();
