import { describe, expect, it } from 'vitest';
import { FEATURES, accuracy, evaluate, fit, makePetData, pairKey, squeeze } from './features';

const data = makePetData(3, 60, 60);
const test = (a: Parameters<typeof evaluate>[1], b: Parameters<typeof evaluate>[2]) => evaluate(data, a, b).test;

describe('feature picker', () => {
  it('makes a balanced, seeded dataset', () => {
    expect(data.train).toHaveLength(60);
    expect(data.test).toHaveLength(60);
    expect(data.train.filter((p) => p.kind === 0)).toHaveLength(30);
    expect(makePetData(3, 60, 60)).toEqual(data);
    for (const p of [...data.train, ...data.test])
      for (const f of FEATURES) {
        expect(p.v[f.id]).toBeGreaterThanOrEqual(f.min);
        expect(p.v[f.id]).toBeLessThanOrEqual(f.max);
      }
  });

  it('good features tell cats from dogs on held-out animals', () => {
    expect(test('weight', 'snout')).toBeGreaterThanOrEqual(0.95);
    expect(test('snout', 'ears')).toBeGreaterThanOrEqual(0.9);
  });

  it('useless features do no better than a coin toss', () => {
    for (const [a, b] of [['tail', 'fur'], ['tail', 'age'], ['fur', 'age']] as const) {
      expect(test(a, b), `${a}+${b}`).toBeLessThanOrEqual(0.6);
    }
  });

  it('one good feature carries a useless partner', () => {
    expect(test('snout', 'fur')).toBeGreaterThan(0.85);
  });

  it('squeezes the training data onto 0..1 and puts the averages inside it', () => {
    const m = fit(data.train, 'weight', 'snout');
    for (const p of data.train) for (const v of squeeze(m, p)) expect(v).toBeGreaterThanOrEqual(0), expect(v).toBeLessThanOrEqual(1);
    expect(m.centres[0][0]).toBeLessThan(m.centres[1][0]);
    expect(accuracy(m, [])).toBe(0);
  });

  it('counts a pair once, whichever order it was picked in', () => {
    expect(pairKey('snout', 'weight')).toBe(pairKey('weight', 'snout'));
  });
});
