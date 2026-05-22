import { describe, expect, it } from 'vitest';
import { GROUPS, PAIRS, WORDS, isBridge, nearest, neighbourGroups, word } from './wordmap';

describe('word map', () => {
  it('has about 60 unique words in five groups, plus words between groups', () => {
    expect(WORDS.length).toBeGreaterThanOrEqual(55);
    expect(WORDS.length).toBeLessThanOrEqual(65);
    expect(new Set(WORDS.map((w) => w.w)).size).toBe(WORDS.length);
    for (const g of GROUPS) expect(WORDS.filter((w) => w.g === g.id).length, g.id).toBeGreaterThanOrEqual(10);
    for (const w of WORDS) {
      expect(w.x).toBeGreaterThanOrEqual(0);
      expect(w.x).toBeLessThanOrEqual(100);
      expect(w.y).toBeGreaterThanOrEqual(0);
      expect(w.y).toBeLessThanOrEqual(100);
    }
  });

  it('similar words sit close together: every grouped word’s nearest neighbours are mostly its own group', () => {
    for (const w of WORDS.filter((x) => x.g)) {
      const own = nearest(w, 3).filter((n) => n.word.g === w.g).length;
      expect(own, w.w).toBeGreaterThanOrEqual(2);
    }
  });

  it('the two-meaning words sit between exactly the groups of their two meanings', () => {
    const expected: Record<string, string[]> = { bat: ['animals', 'sports'], chicken: ['animals', 'food'], rocket: ['food', 'vehicles'] };
    const bridges = WORDS.filter(isBridge).map((w) => w.w).sort();
    expect(bridges).toEqual(Object.keys(expected).sort());
    for (const [w, groups] of Object.entries(expected)) expect([...neighbourGroups(word(w)!, 4)].sort()).toEqual(groups);
  });

  it('every baby → grown-up pair has the same offset', () => {
    const offsets = PAIRS.map(([a, b]) => [word(b)!.x - word(a)!.x, word(b)!.y - word(a)!.y]);
    for (const o of offsets) expect(o).toEqual(offsets[0]);
  });

  it('labels do not overlap on the drawn map', () => {
    // Matches the activity: a 660 × 430 map, pills about 7.6 px per letter + 14 px wide, 24 px tall.
    const box = (w: (typeof WORDS)[number]) => {
      const width = w.w.length * 7.6 + 14;
      const cx = 16 + (w.x / 100) * (660 - 32);
      const cy = 16 + ((100 - w.y) / 100) * (430 - 32);
      return { l: cx - width / 2, r: cx + width / 2, t: cy - 12, b: cy + 12 };
    };
    const boxes = WORDS.map((w) => ({ w: w.w, ...box(w) }));
    for (let i = 0; i < boxes.length; i++)
      for (let j = i + 1; j < boxes.length; j++) {
        const a = boxes[i];
        const b = boxes[j];
        const overlap = a.l < b.r && b.l < a.r && a.t < b.b && b.t < a.b;
        expect(overlap, `${a.w} overlaps ${b.w}`).toBe(false);
      }
  });
});
