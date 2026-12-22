import { describe, expect, it } from 'vitest';
import { features, guess, makeBatch, makeFruit, type Example } from './fruit';
import { RATES, bestSlope, loss, makeData, step } from './gradient';
import { accuracy, makePets, predict, trainAccuracy } from './knn';
import { rng } from './random';

const teach = (pool: string[], n: number, seed = 1): Example[] =>
  makeBatch(pool, n, seed).map((f) => ({ fruit: f, label: f.kind }));

describe('fruit sorter', () => {
  it('knows nothing before it has seen examples', () => {
    const q = makeFruit('apple:red', 0, rng(1));
    expect(guess([], q)).toMatchObject({ label: null, confidence: 'none' });
  });

  it('learns apples and bananas from varied examples', () => {
    const examples = teach(['apple:red', 'banana:yellow', 'apple:green', 'apple:yellow'], 10);
    for (const spec of ['apple:red', 'apple:green', 'apple:yellow', 'banana:yellow']) {
      const q = makeFruit(spec, 99, rng(5));
      expect(guess(examples, q).label, spec).toBe(q.kind);
    }
  });

  it('makes the "green apple" mistake when it only saw red apples, and is very sure about it', () => {
    const examples = teach(['apple:red', 'banana:yellow'], 8);
    const green = makeFruit('apple:green', 99, rng(5));
    const g = guess(examples, green);
    expect(g.label).toBe('banana');
    expect(g.confidence).toBe('high');
  });

  it('scales features to about 0..1', () => {
    const [x, y] = features(makeFruit('banana:yellow', 0, rng(2)));
    expect(x).toBeGreaterThan(0.3);
    expect(x).toBeLessThan(0.6);
    expect(y).toBeGreaterThan(0.35);
    expect(y).toBeLessThan(0.6);
  });
});

describe('k-nearest neighbours', () => {
  const { train, test } = makePets();

  it('k = 1 memorises the training set but does clearly worse on the test set', () => {
    expect(trainAccuracy(train, 1)).toBe(1);
    expect(accuracy(train, test, 7) - accuracy(train, test, 1)).toBeGreaterThan(0.2);
    expect(accuracy(train, test, 7)).toBeGreaterThan(0.85);
  });

  it('votes among the k closest points', () => {
    const p = predict(train, { x: 0.25, y: 0.75 }, 5);
    expect(p.idx).toHaveLength(5);
    expect(p.votes[0] + p.votes[1]).toBe(5);
  });
});

describe('gradient descent', () => {
  const data = makeData();
  const best = bestSlope(data);

  it('the best slope is near the true one and has the least loss', () => {
    expect(Math.abs(best - 0.8)).toBeLessThan(0.1);
    expect(loss(best, data)).toBeLessThan(loss(best + 0.1, data));
    expect(loss(best, data)).toBeLessThan(loss(best - 0.1, data));
  });

  it('a good learning rate converges, a tiny one is slow, a big one overshoots', () => {
    const run = (rate: number, n: number) => {
      let m = 0;
      const path = [m];
      for (let i = 0; i < n; i++) path.push((m = step(m, rate, data)));
      return path;
    };
    expect(Math.abs(run(RATES.right, 15).at(-1)! - best)).toBeLessThan(0.01);
    expect(Math.abs(run(RATES.tiny, 15).at(-1)! - best)).toBeGreaterThan(0.2);
    const big = run(RATES.big, 6).map((m) => Math.sign(m - best));
    const flips = big.slice(1).filter((s, i) => s !== big[i]).length;
    expect(flips).toBeGreaterThan(3);
  });
});
