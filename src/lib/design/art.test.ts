import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { findPictures } from '../../../scripts/art/pictures.mjs';

const root = process.cwd();
const drawn = new Set<string>(JSON.parse(readFileSync(join(root, 'src/lib/design/pictures.json'), 'utf8')));

describe('comic pictures', () => {
  // A picture that isn't in the font shows as the computer's own emoji, which looks
  // different on every machine. Fix: npm run art.
  it('has every picture the app uses', () => {
    const missing = [...findPictures(root)].filter(([picture]) => !drawn.has(picture)).map(([picture, file]) => `${picture} in ${file}`);
    expect(missing).toEqual([]);
  });

  it('limits the font to the pictures it has, so plain digits and # keep their own font', () => {
    const css = readFileSync(join(root, 'src/lib/design/comic-emoji.css'), 'utf8');
    expect(css).toContain('unicode-range');
    expect(css).not.toMatch(/U\+0?0?(23|30)\b/i);
  });
});
