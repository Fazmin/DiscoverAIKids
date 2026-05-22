// Lab 6 "Teachable Trainer": an image classifier trained on doodles drawn in code.
// Each doodle is a few pen strokes with seeded wobble, drawn onto a 32 × 32 grid of
// ink values (0 = paper, 1 = ink). The model's features are that grid shrunk to
// 8 × 8 (each feature is the average ink in a 4 × 4 block: 64 numbers), and it
// classifies with k-nearest neighbours. Because it compares pixels directly, a
// drawing that is shifted, tiny or flipped can fool it, which the lesson discusses.

import { clamp, rng } from './random';

export type DoodleClass = 'sun' | 'house' | 'fish';
export const CLASSES: DoodleClass[] = ['sun', 'house', 'fish'];
export const CLASS_INFO: Record<DoodleClass, { name: string; emoji: string }> = {
  sun: { name: 'Sun', emoji: '☀️' },
  house: { name: 'House', emoji: '🏠' },
  fish: { name: 'Fish', emoji: '🐟' },
};

export const GRID = 32;
export const FEAT = 8;

/** How a doodle differs from a "typical" one. Unusual ones make good tricky examples. */
export type Variant = 'typical' | 'noRays' | 'facingLeft' | 'tiny' | 'tall' | 'scribbly';
export type Stroke = [number, number][];
export type Doodle = {
  id: string;
  cls: DoodleClass;
  variant: Variant;
  /** The drawing as it was drawn. */
  strokes: Stroke[];
  ink: Float32Array;
  /** The same drawing moved to the middle and resized to fill the box: what the model looks at. */
  centred: Float32Array;
  features: number[];
};

const ring = (cx: number, cy: number, rx: number, ry: number, n: number, wob: () => number): Stroke => {
  const pts: Stroke = [];
  for (let i = 0; i <= n; i++) {
    const a = (i / n) * Math.PI * 2;
    pts.push([cx + Math.cos(a) * (rx + wob()), cy + Math.sin(a) * (ry + wob())]);
  }
  return pts;
};

/** Pen strokes for one doodle, in a 0..1 box. */
function strokesFor(cls: DoodleClass, variant: Variant, seed: number): Stroke[] {
  const r = rng(seed);
  const j = (a: number) => (r() * 2 - 1) * a;
  const wob = () => j(variant === 'scribbly' ? 0.03 : 0.012);
  let s: Stroke[] = [];
  switch (cls) {
    case 'sun': {
      const cx = 0.5 + j(0.05);
      const cy = 0.5 + j(0.05);
      const rad = 0.17 + r() * 0.06;
      s.push(ring(cx, cy, rad, rad, 18, wob));
      if (variant !== 'noRays') {
        const n = 7 + Math.floor(r() * 4);
        const turn = r();
        for (let i = 0; i < n; i++) {
          const a = ((i + turn) / n) * Math.PI * 2 + j(0.12);
          const a0 = rad + 0.05;
          const a1 = a0 + 0.09 + r() * 0.06;
          s.push([
            [cx + Math.cos(a) * a0, cy + Math.sin(a) * a0],
            [cx + Math.cos(a) * a1 + wob(), cy + Math.sin(a) * a1 + wob()],
          ]);
        }
      }
      break;
    }
    case 'house': {
      const tall = variant === 'tall';
      const w = tall ? 0.3 : 0.38 + r() * 0.1;
      const x0 = 0.5 - w / 2 + j(0.05);
      const top = (tall ? 0.38 : 0.5) + j(0.04);
      const bottom = 0.86 + j(0.03);
      const apex = top - (tall ? 0.26 : 0.2 + r() * 0.08);
      s.push([
        [x0, top],
        [x0 + wob(), bottom],
        [x0 + w, bottom + wob()],
        [x0 + w + wob(), top],
        [x0, top],
      ]);
      s.push([
        [x0 - 0.05, top + 0.01],
        [x0 + w / 2 + j(0.03), apex],
        [x0 + w + 0.05, top + 0.01],
      ]);
      if (r() < 0.7) {
        const dx = x0 + w * (0.4 + j(0.12));
        s.push([
          [dx, bottom],
          [dx, bottom - 0.15],
          [dx + 0.09, bottom - 0.15],
          [dx + 0.09, bottom],
        ]);
      }
      break;
    }
    case 'fish': {
      const cx = 0.45 + j(0.05);
      const cy = 0.5 + j(0.06);
      const rx = 0.22 + r() * 0.05;
      const ry = 0.12 + r() * 0.05;
      s.push(ring(cx, cy, rx, ry, 18, wob));
      const tx = cx + rx - 0.02;
      const tw = 0.15 + r() * 0.05;
      const th = 0.12 + r() * 0.05;
      s.push([
        [tx, cy],
        [tx + tw, cy - th],
        [tx + tw + wob(), cy + th],
        [tx, cy],
      ]);
      const ex = cx - rx * 0.55;
      const ey = cy - ry * 0.25;
      s.push(ring(ex, ey, 0.018, 0.018, 6, () => 0));
      break;
    }
  }
  // Whole-drawing changes: a little size, shift and tilt for every doodle.
  const flip = variant === 'facingLeft';
  const tiny = variant === 'tiny';
  const scale = tiny ? 0.5 : 0.78 + r() * 0.28;
  const ox = tiny ? (r() < 0.5 ? 0.24 : 0.76) : 0.5 + j(0.1);
  const oy = tiny ? (r() < 0.5 ? 0.26 : 0.74) : 0.5 + j(0.1);
  const rot = j(0.2);
  const cos = Math.cos(rot);
  const sin = Math.sin(rot);
  s = s.map((st) =>
    st.map(([x, y]) => {
      let dx = (x - 0.5) * scale;
      const dy = (y - 0.5) * scale;
      if (flip) dx = -dx;
      return [clamp(ox + dx * cos - dy * sin, 0.02, 0.98), clamp(oy + dx * sin + dy * cos, 0.02, 0.98)] as [number, number];
    }),
  );
  return s;
}

/** Ink on a GRID × GRID canvas: 1 near a stroke, fading to 0 about a pixel away. */
export function rasterize(strokes: Stroke[], size = GRID, pen = 1.1): Float32Array {
  const ink = new Float32Array(size * size);
  const segs: [number, number, number, number][] = [];
  for (const st of strokes) for (let i = 1; i < st.length; i++) segs.push([st[i - 1][0] * size, st[i - 1][1] * size, st[i][0] * size, st[i][1] * size]);
  for (let y = 0; y < size; y++)
    for (let x = 0; x < size; x++) {
      const px = x + 0.5;
      const py = y + 0.5;
      let d = Infinity;
      for (const [x1, y1, x2, y2] of segs) {
        const dx = x2 - x1;
        const dy = y2 - y1;
        const u = clamp(((px - x1) * dx + (py - y1) * dy) / (dx * dx + dy * dy || 1), 0, 1);
        d = Math.min(d, Math.hypot(px - x1 - u * dx, py - y1 - u * dy));
      }
      ink[y * size + x] = clamp(pen + 0.5 - d, 0, 1);
    }
  return ink;
}

/** The model's features: average ink in each 4 × 4 block, so 32 × 32 becomes 8 × 8 = 64 numbers. */
export function features(ink: Float32Array, size = GRID, out = FEAT): number[] {
  const b = size / out;
  const f: number[] = [];
  for (let by = 0; by < out; by++)
    for (let bx = 0; bx < out; bx++) {
      let s = 0;
      for (let y = 0; y < b; y++) for (let x = 0; x < b; x++) s += ink[(by * b + y) * size + bx * b + x];
      f.push(s / (b * b));
    }
  return f;
}

/**
 * The usual first step for drawings (handwritten-digit datasets do this too): move the
 * drawing to the middle and resize it so its longer side fills most of the box.
 */
export function centre(strokes: Stroke[], fill = 0.84): Stroke[] {
  const pts = strokes.flat();
  const xs = pts.map((p) => p[0]);
  const ys = pts.map((p) => p[1]);
  const [x0, x1, y0, y1] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
  const k = fill / Math.max(x1 - x0, y1 - y0, 1e-6);
  const cx = (x0 + x1) / 2;
  const cy = (y0 + y1) / 2;
  return strokes.map((st) => st.map(([x, y]) => [0.5 + (x - cx) * k, 0.5 + (y - cy) * k] as [number, number]));
}

export function makeDoodle(cls: DoodleClass, variant: Variant, seed: number, id: string): Doodle {
  const strokes = strokesFor(cls, variant, seed);
  const ink = rasterize(strokes);
  const centred = rasterize(centre(strokes));
  return { id, cls, variant, strokes, ink, centred, features: features(centred) };
}

/**
 * Training drawers: 10 doodles per class, typical ones first. Later ones add the
 * variety (flipped fish, ray-less suns, tall houses) that the tricky tests need.
 */
const POOL_VARIANTS: Record<DoodleClass, Variant[]> = {
  sun: ['typical', 'typical', 'typical', 'scribbly', 'noRays', 'typical', 'typical', 'noRays', 'scribbly', 'typical'],
  house: ['typical', 'typical', 'typical', 'tall', 'scribbly', 'typical', 'tall', 'typical', 'scribbly', 'typical'],
  fish: ['typical', 'typical', 'typical', 'facingLeft', 'scribbly', 'typical', 'facingLeft', 'typical', 'facingLeft', 'typical'],
};
export const POOL_SIZE = 10;

export function trainingPool(cls: DoodleClass): Doodle[] {
  const base = { sun: 100, house: 200, fish: 300 }[cls];
  return POOL_VARIANTS[cls].map((v, i) => makeDoodle(cls, v, base + i * 7, `${cls}-train-${i}`));
}

/** New doodles the model never trained on: 4 per class, including tricky ones. */
export const TEST_PLAN: [DoodleClass, Variant][] = [
  ['sun', 'typical'],
  ['house', 'typical'],
  ['fish', 'typical'],
  ['sun', 'noRays'],
  ['house', 'tall'],
  ['fish', 'facingLeft'],
  ['sun', 'scribbly'],
  ['house', 'typical'],
  ['fish', 'scribbly'],
  ['sun', 'tiny'],
  ['house', 'tiny'],
  ['fish', 'typical'],
];

export function testSet(): Doodle[] {
  return TEST_PLAN.map(([c, v], i) => makeDoodle(c, v, 900 + i * 13, `test-${i}`));
}

export const distance = (a: number[], b: number[]) => {
  let s = 0;
  for (let i = 0; i < a.length; i++) s += (a[i] - b[i]) ** 2;
  return Math.sqrt(s);
};

export type Guess = { cls: DoodleClass; votes: Record<DoodleClass, number>; confidence: number; neighbours: { d: Doodle; dist: number }[] };

/** k-NN: the k closest training doodles vote. Ties go to the closest one. Confidence is the winner's share of the votes. */
export function classify(train: Doodle[], f: number[], k = 3): Guess | null {
  if (train.length === 0) return null;
  const nn = train
    .map((d) => ({ d, dist: distance(d.features, f) }))
    .sort((a, b) => a.dist - b.dist)
    .slice(0, Math.min(k, train.length));
  const votes: Record<DoodleClass, number> = { sun: 0, house: 0, fish: 0 };
  for (const n of nn) votes[n.d.cls] += 1;
  const top = Math.max(...Object.values(votes));
  const tied = CLASSES.filter((c) => votes[c] === top);
  const cls = tied.length === 1 ? tied[0] : nn.find((n) => tied.includes(n.d.cls))!.d.cls;
  return { cls, votes, confidence: votes[cls] / nn.length, neighbours: nn };
}

/** How many test doodles the model gets right. */
export function score(train: Doodle[], tests: Doodle[], k = 3): number {
  return tests.filter((t) => classify(train, t.features, k)?.cls === t.cls).length;
}

/** The first `n` doodles of each drawer. */
export function firstN(pools: Record<DoodleClass, Doodle[]>, n: Record<DoodleClass, number>): Doodle[] {
  return CLASSES.flatMap((c) => pools[c].slice(0, n[c]));
}
