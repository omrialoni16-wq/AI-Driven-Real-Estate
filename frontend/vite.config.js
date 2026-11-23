import { fileURLToPath } from "node:url";
import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";

const fromHere = (path) => fileURLToPath(new URL(path, import.meta.url));

// https://vite.dev/config/
export default defineConfig({
  plugins: [react(), tailwindcss()],
  resolve: {
    alias: {
      "@": fromHere("./src"),
      // Constants shared with the backend (repository root, shared/).
      "@shared": fromHere("../shared"),
    },
  },
  server: {
    // Let the dev server read shared/, which is outside frontend/.
    fs: { allow: [fromHere("..")] },
  },
});
