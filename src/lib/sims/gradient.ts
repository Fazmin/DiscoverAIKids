// "Learning by going downhill": fit y = m·x to noisy points with gradient descent.
// One parameter keeps the loss curve an exact valley that children can see.

import { gauss, rng } from './random';

export type Data = { xs: number[]; ys: number[] };

export const TRUE_SLOPE = 0.8;

export function makeData(seed = 3, n = 12): Data {
  const rand = rng(seed);
  const xs = Array.from({ length: n }, (_, i) => 0.5 + (4.5 * i) / (n - 1));
  const ys = xs.map((x) => Math.max(0.05, TRUE_SLOPE * x + gauss(rand, 0, 0.35)));
  return { xs, ys };
}

/** Mean squared error of the line y = m·x. */
export function loss(m: number, { xs, ys }: Data): number {
  return xs.reduce((s, x, i) => s + (m * x - ys[i]) ** 2, 0) / xs.length;
}

export function gradient(m: number, { xs, ys }: Data): number {
  return xs.reduce((s, x, i) => s + 2 * (m * x - ys[i]) * x, 0) / xs.length;
}

export function step(m: number, rate: number, data: Data): number {
  return m - rate * gradient(m, data);
}

/** The exact best slope (least squares through the origin). */
export function bestSlope({ xs, ys }: Data): number {
  const sxy = xs.reduce((s, x, i) => s + x * ys[i], 0);
  const sxx = xs.reduce((s, x) => s + x * x, 0);
  return sxy / sxx;
}

/** Learning rates offered in the activity, chosen for this data's curvature. */
export const RATES = { tiny: 0.004, right: 0.04, big: 0.11 } as const;
