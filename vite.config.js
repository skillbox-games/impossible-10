import react from "@vitejs/plugin-react";
import { TanStackRouterVite } from "@tanstack/router-plugin/vite";
import { defineConfig } from "vite";
import path from "node:path";
export default defineConfig({
  base: "/impossible-10/",
  plugins: [TanStackRouterVite({ target: "react", autoCodeSplitting: true }), react()],
  resolve: { alias: { "@": path.resolve(__dirname, "src") } },
  build: {
    chunkSizeWarningLimit: 700,
    rollupOptions: { output: { manualChunks(id) {
      if (id.includes("@supabase")) return "supabase";
      if (id.includes("@tanstack")) return "router";
      if (id.includes("node_modules/react")) return "react";
    } } },
  },
});
