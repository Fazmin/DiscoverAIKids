import { fileURLToPath } from 'node:url';
import { svelte } from '@sveltejs/vite-plugin-svelte';
import { defineConfig } from 'vitest/config';

export default defineConfig({
  plugins: [svelte()],
  // Separate from the dev server's cache: `tauri dev` re-optimises deps while tests run.
  cacheDir: 'node_modules/.vite-vitest',
  resolve: {
    alias: { $lib: fileURLToPath(new URL('./src/lib', import.meta.url)) },
    conditions: ['browser'],
  },
  test: {
    include: ['src/**/*.test.ts'],
    // Vitest 5's on-disk module cache sometimes loads a second copy of the runner after
    // source files are added ("Cannot read properties of undefined (reading 'config')").
    // The suite is small, so caching isn't worth it.
    fsModuleCache: false,
    environment: 'node',
  },
});
