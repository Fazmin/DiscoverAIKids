// The dots and curve fitting behind L04Overfit: polynomial least squares, using Chebyshev
// polynomials so that a degree-9 fit stays accurate.

export type Dot = [number, number];

/** A gentle S-shaped pattern plus noise. Train and test dots come from the same pattern. */
const pattern = (x: number) => 0.5 + 0.38 * Math.sin((x - 0.1) * Math.PI * 1.7);
const NOISE = [0.07, -0.09, 0.05, 0.1, -0.1, 0.06, -0.06, 0.1, -0.08, 0.05];
const NOISE2 = [-0.05, 0.06, -0.07, 0.04, 0.06, -0.05, 0.05, -0.06];
export const TRAIN: Dot[] = NOISE.map((n, i) => [0.03 + i * 0.104, pattern(0.03 + i * 0.104) + n]);
export const TEST: Dot[] = NOISE2.map((n, i) => [0.075 + i * 0.118, pattern(0.075 + i * 0.118) + n]);

const basis = (x: number, degree: number) => {
  const t = x * 2 - 1;
  const out = [1, t];
  for (let k = 2; k <= degree; k++) out.push(2 * t * out[k - 1] - out[k - 2]);
  return out.slice(0, degree + 1);
};

export function fit(dots: Dot[], degree: number): (x: number) => number {
  const n = degree + 1;
  const rows = dots.map(([x]) => basis(x, degree));
  const a = Array.from({ length: n }, (_, i) => [
    ...Array.from({ length: n }, (_, j) => rows.reduce((s, r) => s + r[i] * r[j], 0)),
    rows.reduce((s, r, d) => s + r[i] * dots[d][1], 0),
  ]);
  for (let c = 0; c < n; c++) {
    let p = c;
    for (let r = c + 1; r < n; r++) if (Math.abs(a[r][c]) > Math.abs(a[p][c])) p = r;
    [a[c], a[p]] = [a[p], a[c]];
    for (let r = 0; r < n; r++) {
      if (r === c) continue;
      const m = a[r][c] / a[c][c];
      for (let k = c; k <= n; k++) a[r][k] -= m * a[c][k];
    }
  }
  const w = a.map((row, i) => row[n] / row[i]);
  return (x) => basis(x, degree).reduce((s, b, i) => s + b * w[i], 0);
}

/** How far the curve is from the dots, on average. */
export const miss = (f: (x: number) => number, dots: Dot[]) => dots.reduce((s, [x, y]) => s + Math.abs(f(x) - y), 0) / dots.length;
