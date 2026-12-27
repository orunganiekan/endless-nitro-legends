import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";

// Relative base so the game works from a domain root or from a sub-folder on the VPS.
export default defineConfig({
  base: "./",
  plugins: [react(), tailwindcss()],
  build: { outDir: "dist", sourcemap: false },
  // npm run dev talks to the local backend (node server/index.mjs).
  server: { proxy: { "/api": "http://127.0.0.1:8787" } },
});
