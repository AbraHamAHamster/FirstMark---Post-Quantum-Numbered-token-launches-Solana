import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import { tanstackStart } from "@tanstack/react-start/plugin/vite";
import tailwind from "@tailwindcss/vite";
import { createRequire } from "node:module";
const req = createRequire(import.meta.url);
export default defineConfig({
  plugins: [
    {
      name: "wallet-buffer",
      enforce: "pre",
      resolveId(id, from, opt) {
        if (!opt.ssr && ["buffer", "node:buffer"].includes(id))
          return req.resolve("buffer/");
      },
    },
    tailwind(),
    tanstackStart(),
    react(),
  ],
});
