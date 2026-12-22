// k-nearest neighbours on a 2-D "pets" dataset: size (x) and ear pointiness (y),
// both 0..1. Cats (class 0) cluster top-left, dogs (class 1) bottom-right, with a
// few mislabelled or unusual animals so small k visibly overfits.

import { clamp, gauss, rng } from './random';

export type Pt = { x: number; y: number; c: 0 | 1 };
export type Prediction = { c: 0 | 1; votes: [number, number]; idx: number[] };

export function makePets(seed = 3): { train: Pt[]; test: Pt[] } {
  const rand = rng(seed);
  const cluster = (n: number, cx: number, cy: number, c: 0 | 1, sd: number): Pt[] =>
    Array.from({ length: n }, () => ({
      x: clamp(gauss(rand, cx, sd), 0.03, 0.97),
      y: clamp(gauss(rand, cy, sd), 0.03, 0.97),
      c,
    }));
  const train = [
    ...cluster(16, 0.33, 0.64, 0, 0.15),
    ...cluster(16, 0.64, 0.38, 1, 0.15),
    // Unusual animals: big fluffy cats and small pointy-eared dogs.
    { x: 0.6, y: 0.44, c: 0 as const },
    { x: 0.72, y: 0.3, c: 0 as const },
    { x: 0.55, y: 0.25, c: 0 as const },
    { x: 0.36, y: 0.58, c: 1 as const },
    { x: 0.24, y: 0.74, c: 1 as const },
    { x: 0.45, y: 0.8, c: 1 as const },
  ];
  const test = [...cluster(20, 0.33, 0.64, 0, 0.16), ...cluster(20, 0.64, 0.38, 1, 0.16)];
  return { train, test };
}

export function nearest(points: Pt[], q: { x: number; y: number }, k: number): number[] {
  return points
    .map((p, i) => ({ i, d: (p.x - q.x) ** 2 + (p.y - q.y) ** 2 }))
    .sort((a, b) => a.d - b.d)
    .slice(0, Math.min(k, points.length))
    .map((e) => e.i);
}

export function predict(points: Pt[], q: { x: number; y: number }, k: number): Prediction {
  const idx = nearest(points, q, k);
  const votes: [number, number] = [0, 0];
  for (const i of idx) votes[points[i].c] += 1;
  // Ties go to the single closest neighbour.
  const c = votes[0] === votes[1] ? points[idx[0]].c : votes[0] > votes[1] ? 0 : 1;
  return { c, votes, idx };
}

export function accuracy(train: Pt[], test: Pt[], k: number): number {
  if (test.length === 0) return 0;
  const right = test.filter((p) => predict(train, p, k).c === p.c).length;
  return right / test.length;
}

/** Accuracy on the training points themselves (each point counts itself, as in real k-NN). */
export function trainAccuracy(train: Pt[], k: number): number {
  return accuracy(train, train, k);
}
