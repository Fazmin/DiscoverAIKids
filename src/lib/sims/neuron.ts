// One artificial neuron (Lab 5, NeuronLab): two inputs, two weights and a bias.
// It adds up weight × input for each input, adds the bias, then applies an
// activation: a step (fires 1 if the total is above 0) or a smooth sigmoid.
// A single neuron draws one straight line through the input space, which is why
// it can learn AND and OR but never XOR.

export type Gate = 'and' | 'or' | 'nand' | 'xor';
export type Activation = 'step' | 'sigmoid';

/** The four input rows, in truth-table order. */
export const ROWS: [number, number][] = [
  [0, 0],
  [0, 1],
  [1, 0],
  [1, 1],
];

export const GATES: Record<Gate, { name: string; targets: number[]; text: string }> = {
  and: { name: 'AND', targets: [0, 0, 0, 1], text: 'Output 1 only when both inputs are 1.' },
  or: { name: 'OR', targets: [0, 1, 1, 1], text: 'Output 1 when at least one input is 1.' },
  nand: { name: 'NAND', targets: [1, 1, 1, 0], text: 'Output 0 only when both inputs are 1.' },
  xor: { name: 'XOR', targets: [0, 1, 1, 0], text: 'Output 1 when exactly one input is 1.' },
};

/** Slider ranges used by the activity (and the brute-force check in the tests). */
export const RANGE = { w: [-2, 2], b: [-3, 3], step: 0.1 } as const;

export type Neuron = { w1: number; w2: number; b: number };

export const weightedSum = (n: Neuron, x1: number, x2: number) => n.w1 * x1 + n.w2 * x2 + n.b;
export const stepFn = (z: number) => (z > 0 ? 1 : 0);
export const sigmoid = (z: number) => 1 / (1 + Math.exp(-z));

export function output(n: Neuron, x1: number, x2: number, act: Activation): number {
  const z = weightedSum(n, x1, x2);
  return act === 'step' ? stepFn(z) : sigmoid(z);
}

/** The neuron's answer as 0 or 1 (a sigmoid output of 0.5 or more counts as 1). */
export const decide = (n: Neuron, x1: number, x2: number, act: Activation) => (output(n, x1, x2, act) >= 0.5 ? 1 : 0);

/** How many of the four rows the neuron gets right. */
export function rowsRight(n: Neuron, gate: Gate, act: Activation): number {
  return ROWS.filter(([a, b], i) => decide(n, a, b, act) === GATES[gate].targets[i]).length;
}

/** Rounds slider values to the slider's step, avoiding 0.30000000000000004. */
export const snap = (v: number) => Math.round(v / RANGE.step) * RANGE.step;

/** The best any slider setting can do for a gate (brute force over the slider grid). */
export function bestPossible(gate: Gate, act: Activation = 'step'): number {
  let best = 0;
  const ws: number[] = [];
  for (let v = RANGE.w[0]; v <= RANGE.w[1] + 1e-9; v += 0.2) ws.push(snap(v));
  const bs: number[] = [];
  for (let v = RANGE.b[0]; v <= RANGE.b[1] + 1e-9; v += RANGE.step) bs.push(snap(v));
  for (const w1 of ws) for (const w2 of ws) for (const b of bs) best = Math.max(best, rowsRight({ w1, w2, b }, gate, act));
  return best;
}

/**
 * The line where the weighted sum is exactly 0, clipped to the square [lo, hi]²,
 * or null if it misses the square. Points on one side fire; on the other they don't.
 */
export function boundary(n: Neuron, lo = -0.5, hi = 1.5): [number, number, number, number] | null {
  const pts: [number, number][] = [];
  const add = (x: number, y: number) => {
    if (x >= lo - 1e-9 && x <= hi + 1e-9 && y >= lo - 1e-9 && y <= hi + 1e-9 && !pts.some((p) => Math.abs(p[0] - x) + Math.abs(p[1] - y) < 1e-9)) pts.push([x, y]);
  };
  if (Math.abs(n.w2) > 1e-9) {
    add(lo, -(n.w1 * lo + n.b) / n.w2);
    add(hi, -(n.w1 * hi + n.b) / n.w2);
  }
  if (Math.abs(n.w1) > 1e-9) {
    add(-(n.w2 * lo + n.b) / n.w1, lo);
    add(-(n.w2 * hi + n.b) / n.w1, hi);
  }
  if (pts.length < 2) return null;
  return [pts[0][0], pts[0][1], pts[1][0], pts[1][1]];
}
