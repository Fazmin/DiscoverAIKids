// "Teach the Robot": fruit described by two simple features, colour and shape,
// classified by nearest neighbours. Deliberately transparent so the pattern map
// can show children exactly why Bit guessed what it did.

import { rng } from './random';

export type FruitKind = 'apple' | 'banana';
export type FruitColor = 'red' | 'green' | 'yellow';

export type Fruit = {
  id: number;
  kind: FruitKind;
  color: FruitColor;
  /** Hue in degrees: red ≈ 4, yellow ≈ 52, green ≈ 95. */
  hue: number;
  /** Length ÷ width: apples ≈ 1, bananas ≈ 3. */
  elong: number;
  size: number;
  tilt: number;
};

export type Example = { fruit: Fruit; label: FruitKind };
export type Confidence = 'none' | 'low' | 'medium' | 'high';
export type Guess = { label: FruitKind | null; confidence: Confidence; neighbours: Fruit[] };

const HUE: Record<FruitColor, number> = { red: 4, yellow: 52, green: 95 };

export function parseSpec(spec: string): { kind: FruitKind; color: FruitColor } {
  const [kind, color] = spec.split(':') as [FruitKind, FruitColor];
  return { kind, color };
}

export function makeFruit(spec: string, id: number, rand: () => number): Fruit {
  const { kind, color } = parseSpec(spec);
  return {
    id,
    kind,
    color,
    hue: HUE[color] + (rand() - 0.5) * 12,
    elong: kind === 'apple' ? 1 + rand() * 0.15 : 2.6 + rand() * 0.6,
    size: 0.9 + rand() * 0.2,
    tilt: (rand() - 0.5) * 30,
  };
}

/** A batch of fruit cycling through the pool specs, with small natural variation. */
export function makeBatch(pool: string[], count: number, seed: number, firstId = 0): Fruit[] {
  const rand = rng(seed);
  return Array.from({ length: count }, (_, i) => makeFruit(pool[i % pool.length], firstId + i, rand));
}

/** The two features Bit "sees", each scaled to roughly 0..1. */
export function features(f: Fruit): [number, number] {
  return [f.hue / 120, (f.elong - 1) / 4];
}

function distance(a: Fruit, b: Fruit) {
  const [ax, ay] = features(a);
  const [bx, by] = features(b);
  return Math.hypot(ax - bx, ay - by);
}

/**
 * The three closest examples vote, closer ones counting more, so a near-identical
 * example outweighs two distant ones. Confidence is the winning share of the vote,
 * and stays "low" while Bit has seen fewer than three examples.
 */
export function guess(examples: Example[], q: Fruit, k = 3): Guess {
  if (examples.length === 0) return { label: null, confidence: 'none', neighbours: [] };
  const near = [...examples].sort((a, b) => distance(a.fruit, q) - distance(b.fruit, q)).slice(0, k);
  let apple = 0;
  let total = 0;
  for (const e of near) {
    const w = 1 / (distance(e.fruit, q) + 0.05);
    total += w;
    if (e.label === 'apple') apple += w;
  }
  const label: FruitKind = apple * 2 >= total ? 'apple' : 'banana';
  const share = Math.max(apple, total - apple) / total;
  const confidence: Confidence = near.length < k ? 'low' : share >= 0.85 ? 'high' : 'medium';
  return { label, confidence, neighbours: near.map((e) => e.fruit) };
}

export function fruitColor(f: Pick<Fruit, 'hue'>) {
  return `hsl(${f.hue.toFixed(0)} 78% 50%)`;
}
