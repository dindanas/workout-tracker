import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import { buildPwa } from "./scripts/pwa";
const base = "/workout-tracker/";
const build = process.env.BUILD_ID ?? new Date().toISOString();
export default defineConfig({
  base,
  plugins: [react(), buildPwa(build, base)],
  define: { __BUILD_ID__: JSON.stringify(build) },
  server: { port: 5173, strictPort: true },
  preview: { port: 4173, strictPort: true },
});
