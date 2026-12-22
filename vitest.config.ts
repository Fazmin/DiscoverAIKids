import { fileURLToPath } from 'node:url';
import { svelte } from '@sveltejs/vite-plugin-svelte';
import { defineConfig } from 'vitest/config';

export default defineConfig({
  plugins: [svelte()],
  // Separate from the dev server's cache (`tauri dev` re-optimises deps while tests run)
  // and from Vitest's own module cache in node_modules/.vitest-cache.
  // Run tests with `npm test` / scripts/vitest.mjs: see the note there about drive letters.
  cacheDir: 'node_modules/.vite-vitest',
  resolve: {
    alias: { $lib: fileURLToPath(new URL('./src/lib', import.meta.url)) },
    conditions: ['browser'],
  },
  test: {
    include: ['src/**/*.test.ts'],
    environment: 'node',
  },
});
