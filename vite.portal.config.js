// CrazyGames portal build — separate from the open-web build.
//
//   npm run build:portal   ->  dist-portal/  (zip its CONTENTS for upload)
//
// Differences vs vite.config.js (main game, untouched):
// - base "./"            relative asset paths (CrazyGames requirement;
//                        the main build's "/trap-town-10/" absolute paths
//                        break on portal hosting)
// - VITE_PORTAL defined  enables IS_PORTAL gates (src/lib/portal.js):
//                        guest-only/unlimited, no chat/friends/tournaments,
//                        no social/share/invite, no premium $ packs,
//                        no fake rewarded ads, fast 1-click entry
// - module aliases       Supabase/login/social/share/PWA/legal modules are
//                        replaced with offline/no-op stubs in src/portal/
//                        so no external login, chat backend or cross-promo
//                        code is bundled at all
// - publicDir off        no ads.txt / manifest / robots / sitemap /
//                        share image / version.json in the portal zip
// - index.html transform strips AdSense, Google Fonts, canonical/OG/JSON-LD
//                        to the open-web site, PWA manifest and the boot
//                        watchdog; injects the CrazyGames SDK v3 script
//
// Nothing here changes the main build: `npm run build` still produces the
// open-web dist/ exactly as before.
import react from "@vitejs/plugin-react";
import { TanStackRouterVite } from "@tanstack/router-plugin/vite";
import { defineConfig } from "vite";
import path from "node:path";

const stub = (file) => path.resolve(__dirname, "src/portal/stubs", file);

const portalIndexHtml = {
  name: "portal-index-html",
  transformIndexHtml(html) {
    return html
      // AdSense + external CSP (pagead2/doubleclick/fonts/supabase/formsubmit/ipwho)
      .replace(/<meta name="google-adsense-account"[^>]*>\n?/g, "")
      .replace(/<meta http-equiv="Content-Security-Policy"[^>]*>\n?/g, "")
      // SEO / cross-promotion to the open-web version
      .replace(/<meta name="robots"[^>]*>\n?/g, "")
      .replace(/<meta name="keywords"[^>]*>\n?/g, "")
      .replace(/<meta property="og:[^>]*>\n?/g, "")
      .replace(/<meta name="twitter:[^>]*>\n?/g, "")
      .replace(/<link rel="canonical"[^>]*>\n?/g, "")
      .replace(/<script type="application\/ld\+json">[\s\S]*?<\/script>/g, "")
      // PWA manifest / icons from public/ (not shipped in portal zip)
      .replace(/<link rel="apple-touch-icon"[^>]*>\n?/g, "")
      .replace(/<link rel="manifest"[^>]*>\n?/g, "")
      .replace(/<meta name="(mobile-web-app-capable|apple-mobile-web-app-[^"]*)"[^>]*>\n?/g, "")
      // Google Fonts + Supabase preconnects: portal build makes no
      // external requests besides the CrazyGames SDK itself. Font stacks
      // in index.css fall back to ui-rounded/system-ui.
      .replace(/<link rel="preconnect"[^>]*>/g, "")
      .replace(/<link rel="stylesheet" href="https:\/\/fonts\.googleapis\.com[^>]*>/g, "")
      // Open-web noscript copy (registration + social links) and the
      // stale-cache boot watchdog / chunk guard (portal hosting is fresh).
      .replace(/<noscript>[\s\S]*?<\/noscript>\n?/g, "<noscript>TRAP TOWN 10 needs JavaScript enabled to play.</noscript>\n")
      .replace(/<script src="\.\/chunk-guard\.js"><\/script>\n?/g, "")
      .replace(/<!-- Boot watchdog[\s\S]*?-->\n?/g, "")
      .replace(/<script>window\.__ttBootWatchdog[\s\S]*?<\/script>\n?/g, "")
      .replace(/<title>[\s\S]*?<\/title>/, "<title>TRAP TOWN 10</title>")
      .replace(
        /<meta name="description"[^>]*>/,
        '<meta name="description" content="10 brutal traps. 3 hearts. Only 1% beat Level 10."/>'
      )
      // CrazyGames HTML5 SDK v3 (optional for Basic Launch, required for
      // Full Launch). src/lib/portal.js inits it and fires
      // loading/gameplay events; the game still runs if it is blocked.
      .replace(
        "</head>",
        '<script src="https://sdk.crazygames.com/crazygames-sdk-v3.js"></script>\n</head>'
      );
  },
};

export default defineConfig({
  base: "./",
  publicDir: false,
  define: {
    "import.meta.env.VITE_PORTAL": JSON.stringify("crazygames"),
  },
  plugins: [
    TanStackRouterVite({ target: "react", autoCodeSplitting: false }),
    react(),
    portalIndexHtml,
  ],
  resolve: {
    alias: [
      { find: /^(?:@\/lib|\.)\/supabase(?:\.js)?$/, replacement: stub("supabase.js") },
      { find: /^@\/lib\/share$/, replacement: stub("share.js") },
      { find: /^@\/components\/game\/ShareCard$/, replacement: stub("ShareCard.jsx") },
      { find: /^@\/lib\/registrationEmail$/, replacement: stub("registrationEmail.js") },
      { find: /^@\/components\/home\/SocialChannels$/, replacement: stub("SocialChannels.jsx") },
      { find: /^@\/components\/game\/ShareSheet$/, replacement: stub("ShareSheet.jsx") },
      { find: /^@\/components\/game\/RegisterPrompt$/, replacement: stub("RegisterPrompt.jsx") },
      { find: /^@\/components\/game\/WelcomeGate$/, replacement: stub("WelcomeGate.jsx") },
      { find: /^@\/components\/game\/PwaPrompt$/, replacement: stub("PwaPrompt.jsx") },
      { find: /^@\/components\/legal\/LegalPages$/, replacement: stub("LegalPages.jsx") },
      { find: "@", replacement: path.resolve(__dirname, "src") },
    ],
  },
  build: {
    outDir: "dist-portal",
    emptyOutDir: true,
    chunkSizeWarningLimit: 700,
    rollupOptions: { output: { inlineDynamicImports: true } },
  },
});
