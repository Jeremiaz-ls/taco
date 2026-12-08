import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";
import { fileURLToPath } from "node:url";

// Em desenvolvimento, as chamadas para /api são encaminhadas ao backend Express (porta 3333).
// Assim o navegador enxerga uma única origem e não há problema de CORS.
// O alias "@" permite escrever imports como "@/components/..." em vez de "../../components/...".
export default defineConfig({
  plugins: [react(), tailwindcss()],
  resolve: {
    alias: { "@": fileURLToPath(new URL("./src", import.meta.url)) },
  },
  server: {
    port: 5173,
    proxy: {
      "/api": "http://localhost:3333",
    },
  },
});
