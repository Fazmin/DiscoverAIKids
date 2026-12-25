import { describe, expect, it } from 'vitest';
import { TEST, TRAIN, fit, miss } from './parts/overfit';

describe('the overfitting picture tells the truth', () => {
  const [simple, right, wiggly] = [1, 3, 9].map((degree) => {
    const f = fit(TRAIN, degree);
    return { train: miss(f, TRAIN), test: miss(f, TEST) };
  });
  it('a wigglier curve always fits the training dots better', () => {
    expect(right.train).toBeLessThan(simple.train);
    expect(wiggly.train).toBeLessThan(1e-6);
  });
  it('but the middle one does best on new dots', () => {
    expect(right.test).toBeLessThan(simple.test / 2);
    expect(right.test).toBeLessThan(wiggly.test / 2);
  });
});
