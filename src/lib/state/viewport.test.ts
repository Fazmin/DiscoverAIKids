import { describe, expect, it } from 'vitest';
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

describe('full-height screens', () => {
  // On an iPad 100vh reaches behind the status bar and home bar, which cuts off the buttons
  // at the bottom of lessons and quizzes. Desktop checks can't show that, so look for it here.
  it('use --screen-h, never vh units for a whole screen', () => {
    const src = join(process.cwd(), 'src');
    const wrong = readdirSync(src, { recursive: true, encoding: 'utf8' })
      .filter((f) => /\.(svelte|css|html)$/.test(f))
      .filter((f) => /\b100(vh|svh|lvh)\b/.test(readFileSync(join(src, f), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '')));
    expect(wrong).toEqual([]);
  });
});
