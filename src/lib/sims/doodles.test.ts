import { describe, expect, it } from 'vitest';
import { CLASSES, FEAT, GRID, POOL_SIZE, classify, firstN, makeDoodle, score, testSet, trainingPool } from './doodles';

const pools = { sun: trainingPool('sun'), house: trainingPool('house'), fish: trainingPool('fish') };
const tests = testSet();
const each = (n: number) => ({ sun: n, house: n, fish: n });

describe('teachable doodle classifier (Lab 6)', () => {
  it('draws the same doodles every time', () => {
    const a = makeDoodle('fish', 'typical', 5, 'a');
    const b = makeDoodle('fish', 'typical', 5, 'b');
    expect(Array.from(a.ink)).toEqual(Array.from(b.ink));
    expect(a.ink.length).toBe(GRID * GRID);
    expect(a.features).toHaveLength(FEAT * FEAT);
    expect(Math.max(...a.features)).toBeLessThanOrEqual(1);
  });

  it('has a full drawer for each class and 12 test doodles', () => {
    for (const c of CLASSES) expect(pools[c]).toHaveLength(POOL_SIZE);
    expect(tests).toHaveLength(12);
    for (const c of CLASSES) expect(tests.filter((t) => t.cls === c)).toHaveLength(4);
  });

  it('gets better with more, and more varied, examples', () => {
    const few = score(firstN(pools, each(1)), tests);
    const all = score(firstN(pools, each(POOL_SIZE)), tests);
    expect(few).toBeLessThanOrEqual(9);
    expect(all).toBeGreaterThanOrEqual(11);
  });

  it('misses tricky doodles until the training set has drawings like them', () => {
    const noRays = tests.find((t) => t.variant === 'noRays')!;
    const tall = tests.find((t) => t.variant === 'tall')!;
    const typicalOnly = firstN(pools, each(3)); // the first three of each drawer are typical
    expect(classify(typicalOnly, noRays.features)?.cls).not.toBe('sun');
    expect(classify(typicalOnly, tall.features)?.cls).not.toBe('house');
    const all = firstN(pools, each(POOL_SIZE));
    expect(classify(all, noRays.features)?.cls).toBe('sun');
    expect(classify(all, tall.features)?.cls).toBe('house');
  });

  it('reports confidence as the share of neighbour votes', () => {
    const one = classify(firstN(pools, each(1)), tests[0].features)!;
    expect(one.confidence).toBeCloseTo(1 / 3);
    const g = classify(firstN(pools, each(5)), tests[0].features)!;
    expect(g.neighbours).toHaveLength(3);
    expect(g.votes.sun + g.votes.house + g.votes.fish).toBe(3);
    expect(g.confidence).toBe(g.votes[g.cls] / 3);
    expect(classify([], tests[0].features)).toBeNull();
  });
});
