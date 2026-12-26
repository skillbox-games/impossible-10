import react from "@vitejs/plugin-react";
import { TanStackRouterVite } from "@tanstack/router-plugin/vite";
import { defineConfig } from "vite";
import path from "node:path";
export default defineConfig({
  base: "/impossible-10/",
  plugins: [TanStackRouterVite({ target: "react", autoCodeSplitting: true }), react()],
  resolve: { alias: { "@": path.resolve(__dirname, "src") } },
});
