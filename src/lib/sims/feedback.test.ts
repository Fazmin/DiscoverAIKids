import { describe, expect, it } from 'vitest';
import { CAPS, REVIEWS, isReviewed, makeFlaws, reviewLabel, simulate, summarise, type LoopSettings } from './feedback';

// The lesson's settings: 20 generations, seed 12, a quarter of generations flawed,
// and each review trims that generation's gain by a quarter.
const flaws = makeFlaws(20, 0.25, 12);
const opts = { generations: 20, reviewCost: 0.25, flaws };
const run = (s: Partial<LoopSettings>) => summarise(simulate({ gain: 0.2, cap: null, review: 0, ...s }, opts));

describe('feedback loop (a toy model, not a prediction)', () => {
  it('starts at today’s capability (1×) and has one point per generation', () => {
    const gens = simulate({ gain: 0.2, cap: null, review: 0 }, opts);
    expect(gens).toHaveLength(21);
    expect(gens[0]).toMatchObject({ g: 0, capability: 1, linear: 1 });
  });

  it('compounds without a cap: 20% per generation gives 1.2^20 ≈ 38×', () => {
    expect(run({}).final).toBeCloseTo(1.2 ** 20, 6);
  });

  it('the no-feedback line grows by the same amount every generation', () => {
    expect(run({}).linear).toBeCloseTo(1 + 0.2 * 20, 6);
    expect(run({}).final).toBeGreaterThan(run({}).linear * 7);
  });

  it('a cap is a ceiling: capability levels off just below it and never passes it', () => {
    for (const cap of [3, 5, 10, 20]) {
      const gens = simulate({ gain: 0.4, cap, review: 0 }, opts);
      expect(Math.max(...gens.map((g) => g.capability))).toBeLessThanOrEqual(cap);
      const last = gens.at(-1)!;
      const before = gens.at(-2)!;
      expect(last.capability - before.capability).toBeLessThan(0.05 * cap);
    }
  });

  it('each review trims that generation’s gain by the review cost', () => {
    expect(run({ review: 1 }).final).toBeCloseTo((1 + 0.2 * 0.75) ** 20, 6);
  });

  it('answers the lesson checkpoint: the tightest cap slows the loop most', () => {
    const baseline = run({});
    const reviewAll = run({ review: 1 });
    const halfGain = run({ gain: 0.1 });
    const tightCap = run({ cap: CAPS[0] });
    expect(CAPS[0]).toBe(3);
    expect(tightCap.final).toBeLessThan(halfGain.final);
    expect(halfGain.final).toBeLessThan(reviewAll.final);
    expect(reviewAll.final).toBeLessThan(baseline.final);
    // The numbers quoted in the checkpoint's explanation.
    expect(tightCap.final).toBeGreaterThan(2.8);
    expect(halfGain.final).toBeCloseTo(6.7, 1);
    expect(Math.round(reviewAll.final)).toBe(16);
  });

  it('spreads reviews evenly', () => {
    const gs = Array.from({ length: 20 }, (_, i) => i + 1);
    expect(gs.filter((g) => isReviewed(g, 0))).toEqual([]);
    expect(gs.filter((g) => isReviewed(g, 0.25))).toEqual([4, 8, 12, 16, 20]);
    expect(gs.filter((g) => isReviewed(g, 0.5))).toHaveLength(10);
    expect(gs.filter((g) => isReviewed(g, 0.75))).toHaveLength(15);
    expect(gs.filter((g) => isReviewed(g, 1))).toHaveLength(20);
  });

  it('flaws are seeded and the same every time', () => {
    expect(makeFlaws(20, 0.25, 12)).toEqual(flaws);
    expect(flaws[0]).toBe(false);
    expect(flaws.filter(Boolean).length).toBe(5);
  });

  it('only reviewing every generation catches every flaw (with the lesson’s seed)', () => {
    const missed = REVIEWS.map((r) => run({ review: r }).missed);
    expect(missed[0]).toBe(5);
    expect(missed.slice(1, -1).every((m) => m > 0)).toBe(true);
    expect(missed.at(-1)).toBe(0);
    // More review never lets more flaws through.
    for (let i = 1; i < missed.length; i++) expect(missed[i]).toBeLessThanOrEqual(missed[i - 1]);
  });

  it('an unreviewed flaw is copied into every later generation', () => {
    const gens = simulate({ gain: 0.2, cap: null, review: 0 }, opts);
    const first = gens.find((g) => g.flawed)!;
    expect(gens.slice(first.g).every((g) => g.carried >= 1)).toBe(true);
    expect(gens.slice(0, first.g).every((g) => g.carried === 0)).toBe(true);
  });

  it('flaws never change capability in this toy, only whether they spread', () => {
    const noFlaws = simulate({ gain: 0.2, cap: 50, review: 0.5 }, { ...opts, flaws: [] });
    const withFlaws = simulate({ gain: 0.2, cap: 50, review: 0.5 }, opts);
    expect(withFlaws.map((g) => g.capability)).toEqual(noFlaws.map((g) => g.capability));
  });

  it('every mission in the activity is reachable', () => {
    expect(run({ gain: 0.25 }).final).toBeGreaterThanOrEqual(50); // make it compound
    expect(CAPS.some((c) => c !== null && c <= 10)).toBe(true); // find the bottleneck
    expect(run({ review: 1 })).toMatchObject({ flaws: 5, caught: 5, missed: 0 }); // catch every flaw
  });

  it('labels review shares in words', () => {
    expect(REVIEWS.map(reviewLabel)).toEqual(['Off', '1 in 4 generations', '1 in 2 generations', '3 in 4 generations', 'Every generation']);
  });
});
