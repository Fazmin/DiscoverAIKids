// Tauri doesn't have a Node.js server to do proper SSR
// so we use adapter-static with a fallback to index.html to put the site in SPA mode
// See: https://svelte.dev/docs/kit/single-page-apps
// See: https://v2.tauri.app/start/frontend/sveltekit/ for more info
//
// VITE_EDITION=web builds the same pages for a browser instead (see docs/WEB.md): the Rust
// core runs as WebAssembly, BASE_PATH is the folder the site lives in, and a service worker
// lets it be played offline.
import process from "node:process";
import adapter from "@sveltejs/adapter-static";
import { vitePreprocess } from "@sveltejs/vite-plugin-svelte";

const web = process.env.VITE_EDITION === "web";

/** @type {import('@sveltejs/kit').Config} */
const config = {
  preprocess: vitePreprocess(),
  kit: {
    adapter: adapter({
      fallback: "index.html",
      ...(web && { pages: "site-dist/play", assets: "site-dist/play" }),
    }),
    alias: { $backend: web ? "src/lib/api/web.ts" : "src/lib/api/tauri.ts" },
    ...(web && {
      paths: { base: process.env.BASE_PATH ?? "", relative: false },
      outDir: ".svelte-kit/web",
    }),
    // Registered by the web edition itself (src/routes/+layout.svelte).
    serviceWorker: { register: false },
    files: { serviceWorker: web ? "src/service-worker" : "src/no-service-worker" },
  },
};

export default config;
