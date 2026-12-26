import react from "@vitejs/plugin-react";
import { TanStackRouterVite } from "@tanstack/router-plugin/vite";
import { defineConfig } from "vite";
import path from "node:path";
export default defineConfig({
  base: "/trap-town-10/",
  plugins: [TanStackRouterVite({ target: "react", autoCodeSplitting: false }), react()],
  resolve: { alias: { "@": path.resolve(__dirname, "src") } },
  build: {
    chunkSizeWarningLimit: 700,
    // Single bundle: no lazy chunks, so a deploy can never strand a
    // cached page on a deleted chunk file.
    rollupOptions: { output: { inlineDynamicImports: true } },
  },
});
