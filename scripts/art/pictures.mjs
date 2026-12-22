// Finds every pictograph the app can show: in lessons, quizzes, screens and the Rust core.
// Used by scripts/build-art.mjs (to draw them) and src/lib/design/art.test.ts (to check
// that none is missing, since a missing one falls back to the computer's own emoji).

import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';

const PICTURE = /\p{Extended_Pictographic}|\p{Regional_Indicator}|\u20e3/u;
const segmenter = new Intl.Segmenter('en', { granularity: 'grapheme' });
// Written as plain text, never shown as a picture.
const TEXT_ONLY = new Set(['™', '®']);

/** @type {[string, RegExp][]} */
const PLACES = [
  ['content', /\.ya?ml$/],
  ['src', /\.(svelte|ts|json|css)$/],
  ['src-tauri/src', /\.rs$/],
];

/** @param {string} picture */
export const key = (picture) => picture.replace(/\ufe0f/g, '');
/** @param {string} picture */
export const codes = (picture) => [...key(picture)].map((c) => (c.codePointAt(0) ?? 0).toString(16).padStart(4, '0')).join('-');

/**
 * Map of picture → the first file that uses it.
 * @param {string} root
 * @returns {Map<string, string>}
 */
export function findPictures(root) {
  const found = new Map();
  for (const [dir, wanted] of PLACES) {
    for (const file of readdirSync(join(root, dir), { recursive: true, encoding: 'utf8' }).sort()) {
      if (!wanted.test(file) || /art\.test\.ts$/.test(file)) continue;
      const text = readFileSync(join(root, dir, file), 'utf8').replace(/\\u\{([0-9a-f]+)\}/gi, (_, h) => String.fromCodePoint(parseInt(h, 16)));
      for (const { segment } of segmenter.segment(text)) {
        if (!PICTURE.test(segment)) continue;
        const k = key(segment);
        if (!TEXT_ONLY.has(k) && !found.has(k)) found.set(k, `${dir}/${file}`);
      }
    }
  }
  return found;
}
