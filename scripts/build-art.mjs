#!/usr/bin/env node
// Draws the app's comic pictures and packs them into one colour font (docs/ART.md).
//
//   npm run art              draw every picture the app uses
//   npm run art -- --check   only check that none is missing
//
// Needs Python 3 with fonttools, brotli and skia-pathops. The first run sets that up in
// .tools/art (git-ignored); the finished font is committed, so nobody else needs it.

import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { codes, findPictures } from './art/pictures.mjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const design = join(root, 'src', 'lib', 'design');
const listFile = join(design, 'pictures.json');
const fontFile = join(design, 'comic-emoji.woff2');
const source = join(root, 'node_modules', '@iconify-json', 'fluent-emoji-flat');
const originals = join(root, 'scripts', 'art', 'originals');

const pictures = findPictures(root);

if (process.argv.includes('--check')) {
  const drawn = new Set(JSON.parse(readFileSync(listFile, 'utf8')));
  const missing = [...pictures].filter(([p]) => !drawn.has(p));
  for (const [p, file] of missing) console.log(`${p}  ${codes(p)}  ${file}`);
  console.log(`${pictures.size} pictures in use, ${missing.length} not drawn`);
  process.exit(missing.length ? 1 : 0);
}

const names = new Map(Object.entries(JSON.parse(readFileSync(join(source, 'chars.json'), 'utf8'))).map(([c, n]) => [c.toLowerCase().replace(/-fe0f/g, ''), n]));
names.set('1f449', 'backhand-index-pointing-right');

const wanted = [];
const undrawn = [];
for (const [p, file] of pictures) {
  const cp = codes(p);
  const own = existsSync(join(originals, `${cp}.svg`));
  if (own || names.has(cp)) wanted.push({ c: p, cp, fluent: names.get(cp) ?? null });
  else undrawn.push(`${p}  ${cp}  first used in ${file}`);
}
if (undrawn.length) {
  console.error(`No drawing for:\n  ${undrawn.join('\n  ')}\nAdd one as scripts/art/originals/<codes>.svg (32 × 32 grid).`);
  process.exit(1);
}

const venv = join(root, '.tools', 'art');
const python = join(venv, process.platform === 'win32' ? 'Scripts/python.exe' : 'bin/python');
if (!existsSync(python)) {
  mkdirSync(dirname(venv), { recursive: true });
  execFileSync(process.env.PYTHON ?? 'python3', ['-m', 'venv', venv], { stdio: 'inherit' });
  execFileSync(python, ['-m', 'pip', 'install', '--quiet', 'fonttools==4.69.1', 'brotli', 'skia-pathops==0.9.2'], { stdio: 'inherit' });
}

wanted.sort((a, b) => (a.cp < b.cp ? -1 : 1));
const job = join(venv, 'pictures.json');
writeFileSync(job, JSON.stringify(wanted));
execFileSync(python, ['-I', join(root, 'scripts', 'art', 'build_emoji.py'), job, join(source, 'icons.json'), fontFile], { stdio: 'inherit' });

// The browser asks this font only for the characters it draws.
const points = [...new Set(wanted.flatMap((w) => w.cp.split('-')).concat('fe0f', '200d'))].map((h) => parseInt(h, 16)).sort((a, b) => a - b);
const ranges = [];
for (const p of points) {
  const last = ranges.at(-1);
  if (last && p === last[1] + 1) last[1] = p;
  else ranges.push([p, p]);
}
const hex = (n) => n.toString(16).toUpperCase();
writeFileSync(
  join(design, 'comic-emoji.css'),
  `/* Made by scripts/build-art.mjs. Don't edit by hand: see docs/ART.md. */
@font-face {
  font-family: 'Bit Comic Emoji';
  src: url('./comic-emoji.woff2') format('woff2');
  font-display: block;
  unicode-range: ${ranges.map(([a, b]) => (a === b ? `U+${hex(a)}` : `U+${hex(a)}-${hex(b)}`)).join(', ')};
}

/* Dark mode: the same stickers with a pale die-cut edge. */
@font-palette-values --comic-night {
  font-family: 'Bit Comic Emoji';
  base-palette: 1;
}
`,
);
writeFileSync(listFile, `${JSON.stringify(wanted.map((w) => w.c))}\n`);
