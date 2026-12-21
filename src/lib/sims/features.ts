// Feature Picker (Lab 3): a seeded cat/dog dataset with six measured features, and a
// "nearest average" classifier that uses just two of them. Some features separate cats
// from dogs well; others are the same for both and are useless.
//
// The classifier squeezes each feature onto 0..1 (using the training data's range),
// finds the average cat and the average dog, and labels a new animal by whichever
// average is closer. Accuracy is measured on held-out animals it never saw.

import { clamp, gauss, rng } from './random';

export type FeatureId = 'weight' | 'snout' | 'ears' | 'tail' | 'fur' | 'age';
export type Pet = { id: number; kind: 0 | 1; v: Record<FeatureId, number> };

export const KINDS = ['cat', 'dog'] as const;

export const FEATURES: { id: FeatureId; name: string; unit: string; min: number; max: number; digits: number }[] = [
  { id: 'weight', name: 'Weight', unit: 'kg', min: 0, max: 45, digits: 1 },
  { id: 'snout', name: 'Snout length', unit: 'cm', min: 0, max: 14, digits: 1 },
  { id: 'ears', name: 'Ear pointiness', unit: '0–10', min: 0, max: 10, digits: 1 },
  { id: 'tail', name: 'Tail length', unit: 'cm', min: 0, max: 60, digits: 0 },
  { id: 'fur', name: 'Fur darkness', unit: '0–10', min: 0, max: 10, digits: 1 },
  { id: 'age', name: 'Age', unit: 'years', min: 0, max: 16, digits: 1 },
];

export const feature = (id: FeatureId) => FEATURES.find((f) => f.id === id)!;

function makePet(id: number, kind: 0 | 1, rand: () => number): Pet {
  const cat = kind === 0;
  return {
    id,
    kind,
    v: {
      weight: cat ? clamp(gauss(rand, 4.6, 1.1), 2.4, 7.5) : clamp(gauss(rand, 20, 9), 4, 42),
      snout: cat ? clamp(gauss(rand, 2.1, 0.55), 1, 3.8) : clamp(gauss(rand, 7.2, 2.3), 2.4, 13),
      ears: cat ? clamp(gauss(rand, 8.1, 1.1), 4.5, 10) : clamp(gauss(rand, 4.8, 2.4), 0, 10),
      // The same spread for cats and dogs: no help at all.
      tail: clamp(gauss(rand, 29, 8), 8, 55),
      fur: clamp(gauss(rand, 5, 2.4), 0, 10),
      age: clamp(gauss(rand, 6.5, 3.4), 0.5, 15.5),
    },
  };
}

export function makePetData(seed = 11, nTrain = 60, nTest = 40): { train: Pet[]; test: Pet[] } {
  const rand = rng(seed);
  const all: Pet[] = [];
  for (let i = 0; i < nTrain + nTest; i++) all.push(makePet(i, (i % 2) as 0 | 1, rand));
  return { train: all.slice(0, nTrain), test: all.slice(nTrain) };
}

export type Model = {
  fx: FeatureId;
  fy: FeatureId;
  lo: [number, number];
  hi: [number, number];
  /** The average cat and average dog, in squeezed 0..1 units. */
  centres: [[number, number], [number, number]];
};

export function squeeze(m: Pick<Model, 'fx' | 'fy' | 'lo' | 'hi'>, p: Pet): [number, number] {
  const s = (v: number, k: 0 | 1) => (m.hi[k] === m.lo[k] ? 0.5 : (v - m.lo[k]) / (m.hi[k] - m.lo[k]));
  return [s(p.v[m.fx], 0), s(p.v[m.fy], 1)];
}

export function fit(train: Pet[], fx: FeatureId, fy: FeatureId): Model {
  const xs = train.map((p) => p.v[fx]);
  const ys = train.map((p) => p.v[fy]);
  const base = { fx, fy, lo: [Math.min(...xs), Math.min(...ys)] as [number, number], hi: [Math.max(...xs), Math.max(...ys)] as [number, number] };
  const centre = (kind: 0 | 1): [number, number] => {
    const pts = train.filter((p) => p.kind === kind).map((p) => squeeze(base, p));
    return [pts.reduce((s, q) => s + q[0], 0) / pts.length, pts.reduce((s, q) => s + q[1], 0) / pts.length];
  };
  return { ...base, centres: [centre(0), centre(1)] };
}

export function classify(m: Model, p: Pet): 0 | 1 {
  const [x, y] = squeeze(m, p);
  const d = (c: [number, number]) => (x - c[0]) ** 2 + (y - c[1]) ** 2;
  return d(m.centres[0]) <= d(m.centres[1]) ? 0 : 1;
}

export function accuracy(m: Model, pets: Pet[]): number {
  if (!pets.length) return 0;
  return pets.filter((p) => classify(m, p) === p.kind).length / pets.length;
}

export function evaluate(data: { train: Pet[]; test: Pet[] }, fx: FeatureId, fy: FeatureId) {
  const model = fit(data.train, fx, fy);
  return { model, train: accuracy(model, data.train), test: accuracy(model, data.test) };
}

/** Real-unit value at squeezed position `t` (0..1) along axis `k`. */
export const unsqueeze = (m: Model, k: 0 | 1, t: number) => m.lo[k] + t * (m.hi[k] - m.lo[k]);

/** Unordered key for a pair of features, so "weight + snout" and "snout + weight" count once. */
export const pairKey = (a: FeatureId, b: FeatureId) => [a, b].sort().join('+');
