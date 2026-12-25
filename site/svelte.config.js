// The website around the web edition (docs/WEB.md). It shares the app's components and
// artwork ($lib is the app's own src/lib), and every page is plain HTML before any script runs.
import process from "node:process";
import adapter from "@sveltejs/adapter-static";
import { vitePreprocess } from "@sveltejs/vite-plugin-svelte";

/** @type {import('@sveltejs/kit').Config} */
export default {
  preprocess: vitePreprocess(),
  kit: {
    adapter: adapter(),
    files: { lib: "../src/lib" },
    // Bit's component can follow a signed-in child; the website has none.
    alias: { $backend: "src/no-backend.ts" },
    paths: { base: process.env.BASE_PATH ?? "", relative: false },
    prerender: { entries: ["/", "/404"], crawl: false },
  },
};
