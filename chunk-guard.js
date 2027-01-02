// Stale-cache chunk recovery, loaded before the app bundle.
// If a dynamically imported module 404s (cached page after a deploy),
// or a hashed /assets/ script/stylesheet fails to load at all (stale
// cached index.html pointing at a deleted bundle), reload once with a
// cache-bust param instead of an error screen / eternal loading splash.
(function () {
  function reloadOnce(key) {
    try {
      var guard = "tt_chunk_reload_" + key;
      if (sessionStorage.getItem(guard)) return;
      sessionStorage.setItem(guard, "1");
      var u = new URL(location.href);
      u.searchParams.set("v", String(Date.now()));
      location.replace(u.toString());
    } catch { /* ignore */ }
  }
  window.addEventListener("vite:preloadError", function (e) {
    e.preventDefault();
    reloadOnce("preload");
  });
  window.addEventListener("error", function (e) {
    // Resource load errors carry no message: the target is the element.
    var el = e && e.target;
    if (el && (el.tagName === "SCRIPT" || el.tagName === "LINK")) {
      var url = String(el.src || el.href || "");
      if (url.indexOf("/assets/") !== -1) { reloadOnce("resource"); return; }
    }
    var m = String((e && e.message) || "");
    if (/dynamically imported module|ChunkLoadError|Importing a module script failed/i.test(m)) {
      reloadOnce("chunk");
    }
  }, true);
  window.addEventListener("unhandledrejection", function (e) {
    var m = String((e && e.reason && e.reason.message) || (e && e.reason) || "");
    if (/dynamically imported module|ChunkLoadError|Importing a module script failed/i.test(m)) {
      reloadOnce("chunk");
    }
  });
})();
