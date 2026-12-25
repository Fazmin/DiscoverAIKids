import { fileURLToPath } from 'node:url';
import { svelte } from '@sveltejs/vite-plugin-svelte';
import { defineConfig } from 'vitest/config';

const at = (path: string) => fileURLToPath(new URL(path, import.meta.url));

export default defineConfig({
  plugins: [svelte()],
  // Separate from the dev server's cache (`tauri dev` re-optimises deps while tests run)
  // and from Vitest's own module cache in node_modules/.vitest-cache.
  // Run tests with `npm test` / scripts/vitest.mjs: see the note there about drive letters.
  cacheDir: 'node_modules/.vite-vitest',
  resolve: {
    alias: {
      $lib: at('./src/lib'),
      $backend: at('./src/lib/api/tauri.ts'),
      '$app/paths': at('./src/lib/testing/app.ts'),
      '$app/navigation': at('./src/lib/testing/app.ts'),
    },
    conditions: ['browser'],
  },
  test: {
    include: ['src/**/*.test.ts'],
    environment: 'node',
  },
});
