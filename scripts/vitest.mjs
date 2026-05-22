#!/usr/bin/env node
// Starts Vitest from the project's canonical path. On Windows, a working folder with a
// lowercase drive letter (d:\ instead of D:\, as some editors and shells report it)
// makes Node load two copies of Vitest's runner, and every suite then fails with
// "Cannot read properties of undefined (reading 'config')". Arguments pass through:
//
//   node scripts/vitest.mjs run          (what `npm test` does)
//   node scripts/vitest.mjs              (watch mode)

import { spawnSync } from 'node:child_process';
import { realpathSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = realpathSync.native(join(dirname(fileURLToPath(import.meta.url)), '..'));
const cli = join(root, 'node_modules', 'vitest', 'vitest.mjs');
const run = spawnSync(process.execPath, [cli, ...process.argv.slice(2)], { cwd: root, stdio: 'inherit' });
process.exit(run.status ?? 1);
