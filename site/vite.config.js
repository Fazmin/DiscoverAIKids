import { join } from "node:path";
import { defineConfig } from "vite";
import { sveltekit } from "@sveltejs/kit/vite";

export default defineConfig({
  plugins: [sveltekit()],
  cacheDir: "../node_modules/.vite-site",
  clearScreen: false,
  server: { port: 1440, strictPort: true, host: "127.0.0.1", fs: { allow: [join(import.meta.dirname, "..")] } },
});
