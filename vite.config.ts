import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
export default defineConfig(({ mode }) => ({
  base: mode === "pages" ? "./" : "/",
  worker: { format: "es" },
  plugins: [react()],
  server: { host: "127.0.0.1" },
  build: { target: "es2023" },
}));
