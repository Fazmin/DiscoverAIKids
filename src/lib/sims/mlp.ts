// A tiny neural network for Lab 5 (MiniNetwork): 2 inputs → H hidden neurons (tanh)
// → 1 output neuron (sigmoid), trained with plain full-batch gradient descent on
// cross-entropy loss. Everything is seeded, so a run looks the same every time.

import { clamp, gauss, rng } from './random';

export type Sample = { x: number; y: number; c: 0 | 1 };
export type DatasetId = 'blobs' | 'xor' | 'circle';

export const DATASETS: { id: DatasetId; name: string }[] = [
  { id: 'blobs', name: 'Two blobs' },
  { id: 'xor', name: 'XOR corners' },
  { id: 'circle', name: 'Circle' },
];

export type Net = {
  h: number;
  /** Hidden weights, two per hidden neuron: [w_x, w_y, w_x, w_y, …]. */
  w1: Float64Array;
  b1: Float64Array;
  w2: Float64Array;
  b2: number;
  epochs: number;
  /** Multiplications done so far (forward and backward), to show how much arithmetic training takes. */
  mults: number;
};

/** Points in the square [-1, 1]². */
export function makeDataset(id: DatasetId, seed = 7): Sample[] {
  const rand = rng(seed);
  const out: Sample[] = [];
  const c = (v: number) => clamp(v, -0.98, 0.98);
  if (id === 'blobs') {
    for (let i = 0; i < 120; i++) {
      const k = (i % 2) as 0 | 1;
      out.push({ x: c(gauss(rand, k ? 0.42 : -0.42, 0.24)), y: c(gauss(rand, k ? 0.38 : -0.38, 0.24)), c: k });
    }
  } else if (id === 'xor') {
    const corners = [
      [-0.52, -0.52, 0],
      [0.52, 0.52, 0],
      [-0.52, 0.52, 1],
      [0.52, -0.52, 1],
    ] as const;
    for (let i = 0; i < 120; i++) {
      const [cx, cy, k] = corners[i % 4];
      out.push({ x: c(gauss(rand, cx, 0.17)), y: c(gauss(rand, cy, 0.17)), c: k });
    }
  } else {
    for (let i = 0; i < 150; i++) {
      const inner = i % 2 === 0;
      const r = inner ? 0.42 * Math.sqrt(rand()) : 0.62 + 0.33 * rand();
      const a = 2 * Math.PI * rand();
      out.push({ x: c(r * Math.cos(a)), y: c(r * Math.sin(a)), c: inner ? 1 : 0 });
    }
  }
  return out;
}

export function initNet(h: number, seed = 1): Net {
  const rand = rng(seed * 7919 + h);
  const u = (s: number) => (rand() * 2 - 1) * s;
  const s1 = Math.sqrt(6 / (2 + h));
  const s2 = Math.sqrt(6 / (h + 1));
  return {
    h,
    w1: Float64Array.from({ length: 2 * h }, () => u(s1)),
    b1: Float64Array.from({ length: h }, () => u(0.3)),
    w2: Float64Array.from({ length: h }, () => u(s2)),
    b2: 0,
    epochs: 0,
    mults: 0,
  };
}

export const sigmoid = (z: number) => 1 / (1 + Math.exp(-z));

/** The output (probability of class 1) and, optionally, the hidden activations. */
export function forward(net: Net, x: number, y: number, hidden?: Float64Array): number {
  let z = net.b2;
  for (let j = 0; j < net.h; j++) {
    const a = Math.tanh(net.w1[2 * j] * x + net.w1[2 * j + 1] * y + net.b1[j]);
    if (hidden) hidden[j] = a;
    z += net.w2[j] * a;
  }
  return sigmoid(z);
}

const EPS = 1e-7;

/** Mean cross-entropy loss: low when the network is confidently right. */
export function loss(net: Net, data: Sample[]): number {
  let s = 0;
  for (const p of data) {
    const o = forward(net, p.x, p.y);
    s -= p.c ? Math.log(o + EPS) : Math.log(1 - o + EPS);
  }
  return s / data.length;
}

export function accuracy(net: Net, data: Sample[]): number {
  if (!data.length) return 0;
  return data.filter((p) => (forward(net, p.x, p.y) >= 0.5 ? 1 : 0) === p.c).length / data.length;
}

/** One epoch of full-batch gradient descent (backpropagation). Mutates the net. */
export function trainEpoch(net: Net, data: Sample[], lr: number): void {
  const { h } = net;
  const gw1 = new Float64Array(2 * h);
  const gb1 = new Float64Array(h);
  const gw2 = new Float64Array(h);
  let gb2 = 0;
  const a = new Float64Array(h);
  for (const p of data) {
    const o = forward(net, p.x, p.y, a);
    const d = o - p.c; // d(loss)/d(output pre-activation) for sigmoid + cross-entropy
    gb2 += d;
    for (let j = 0; j < h; j++) {
      gw2[j] += d * a[j];
      const dh = d * net.w2[j] * (1 - a[j] * a[j]);
      gb1[j] += dh;
      gw1[2 * j] += dh * p.x;
      gw1[2 * j + 1] += dh * p.y;
    }
  }
  const n = data.length;
  for (let j = 0; j < h; j++) {
    net.w2[j] -= (lr * gw2[j]) / n;
    net.b1[j] -= (lr * gb1[j]) / n;
    net.w1[2 * j] -= (lr * gw1[2 * j]) / n;
    net.w1[2 * j + 1] -= (lr * gw1[2 * j + 1]) / n;
  }
  net.b2 -= (lr * gb2) / n;
  net.epochs += 1;
  // Forward: 3 per hidden neuron. Backward: 6 per hidden neuron (as written above).
  net.mults += n * 9 * h;
}

/** Trains until accuracy reaches `target` or `maxEpochs` pass. Returns the epochs used. */
export function trainUntil(net: Net, data: Sample[], lr: number, target: number, maxEpochs: number): number {
  const start = net.epochs;
  while (net.epochs - start < maxEpochs) {
    trainEpoch(net, data, lr);
    if ((net.epochs - start) % 10 === 0 && accuracy(net, data) >= target) break;
  }
  return net.epochs - start;
}

export const LEARNING_RATES = [0.1, 0.5, 2] as const;
