// Lab 6 "Computer Vision": greyscale pictures drawn in code, 3×3 convolution kernels,
// and template matching (sliding a "face filter" over a scene to detect faces).
//
// Brightness runs 0 (black) to 255 (white), the numbers a camera stores. Like most
// neural networks, `convolve` slides the kernel without flipping it (strictly that is
// "cross-correlation"; for symmetric kernels the two are the same).

import { clamp, gauss, rng } from './random';

export type Gray = { w: number; h: number; data: Float32Array };

export const gray = (w: number, h: number, fill = 0): Gray => ({ w, h, data: new Float32Array(w * h).fill(fill) });

/** Pixel value with the border repeated outwards (so edges of the picture stay calm). */
export function at(img: Gray, x: number, y: number): number {
  const xx = clamp(Math.round(x), 0, img.w - 1);
  const yy = clamp(Math.round(y), 0, img.h - 1);
  return img.data[yy * img.w + xx];
}

// ---------------------------------------------------------------- kernels

export type KernelKey = 'identity' | 'blur' | 'sharpen' | 'edgeX' | 'edgeY' | 'outline';
export type Kernel = { name: string; k: number[]; div: number; about: string };

export const KERNELS: Record<KernelKey, Kernel> = {
  identity: { name: 'Identity', k: [0, 0, 0, 0, 1, 0, 0, 0, 0], div: 1, about: 'Keeps each pixel exactly as it was.' },
  blur: { name: 'Blur', k: [1, 1, 1, 1, 1, 1, 1, 1, 1], div: 9, about: 'The average of a pixel and its 8 neighbours.' },
  sharpen: { name: 'Sharpen', k: [0, -1, 0, -1, 5, -1, 0, -1, 0], div: 1, about: 'Boosts a pixel that differs from its neighbours.' },
  edgeX: { name: 'Edge x', k: [-1, 0, 1, -2, 0, 2, -1, 0, 1], div: 1, about: 'Right side minus left side: finds up-and-down edges.' },
  edgeY: { name: 'Edge y', k: [-1, -2, -1, 0, 0, 0, 1, 2, 1], div: 1, about: 'Bottom minus top: finds side-to-side edges.' },
  outline: { name: 'Outline', k: [-1, -1, -1, -1, 8, -1, -1, -1, -1], div: 1, about: '8 × the pixel minus its neighbours: every edge.' },
};
export const KERNEL_KEYS = Object.keys(KERNELS) as KernelKey[];

/** A custom kernel divides by the sum of its numbers when that sum is above 0 (so it keeps brightness). */
export const autoDivisor = (k: number[]) => {
  const s = k.reduce((a, b) => a + b, 0);
  return s > 0 ? s : 1;
};

/** Kernels whose numbers add up to 0 answer "how much does it change here?", so we show the size of the result. */
export const isEdgeKernel = (k: number[]) => k.reduce((a, b) => a + b, 0) === 0;

/** The 3×3 neighbourhood around (x, y), row by row. */
export function patch(img: Gray, x: number, y: number): number[] {
  const out: number[] = [];
  for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) out.push(at(img, x + dx, y + dy));
  return out;
}

/** One output pixel, with its working: the 9 products and their sum before dividing. */
export function pixelWork(img: Gray, k: number[], div: number, x: number, y: number) {
  const p = patch(img, x, y);
  const products = p.map((v, i) => v * k[i]);
  const sum = products.reduce((a, b) => a + b, 0);
  return { patch: p, products, sum, value: sum / div };
}

/** Slides the kernel over every pixel. Results are raw numbers (they can be below 0 or above 255). */
export function convolve(img: Gray, k: number[], div = 1): Gray {
  const out = gray(img.w, img.h);
  const { w, h, data } = img;
  for (let y = 0; y < h; y++) {
    const ys = [Math.max(0, y - 1), y, Math.min(h - 1, y + 1)];
    for (let x = 0; x < w; x++) {
      const xs = [Math.max(0, x - 1), x, Math.min(w - 1, x + 1)];
      let s = 0;
      for (let j = 0; j < 3; j++) for (let i = 0; i < 3; i++) s += data[ys[j] * w + xs[i]] * k[j * 3 + i];
      out.data[y * w + x] = s / div;
    }
  }
  return out;
}

/** What a result looks like on screen: 0–255, using the size of the number for edge kernels. */
export const shown = (v: number, edge: boolean) => clamp(Math.round(edge ? Math.abs(v) : v), 0, 255);

/** RGBA pixels for a canvas, each picture pixel `scale` × `scale` screen pixels. */
export function toRGBA(img: Gray, edge = false, scale = 1): Uint8ClampedArray {
  const W = img.w * scale;
  const out = new Uint8ClampedArray(W * img.h * scale * 4);
  for (let y = 0; y < img.h * scale; y++)
    for (let x = 0; x < W; x++) {
      const v = shown(img.data[Math.floor(y / scale) * img.w + Math.floor(x / scale)], edge);
      const o = (y * W + x) * 4;
      out[o] = out[o + 1] = out[o + 2] = v;
      out[o + 3] = 255;
    }
  return out;
}

/** Average size of the results inside a box: how strongly a kernel "fires" there. */
export function meanAbs(img: Gray, x0: number, y0: number, x1: number, y1: number): number {
  let s = 0;
  let n = 0;
  for (let y = y0; y < y1; y++)
    for (let x = x0; x < x1; x++) {
      s += Math.abs(img.data[y * img.w + x]);
      n += 1;
    }
  return n ? s / n : 0;
}

/**
 * The custom-kernel challenges, judged on the "stripes" picture (up-and-down bars on
 * the left half, side-to-side bars on the right). A kernel finds vertical edges if it
 * fires strongly on the left and at most a third as much on the right.
 */
export type Challenge = 'vertical' | 'horizontal';
export function challengeScore(k: number[]): { left: number; right: number } {
  const img = picture('stripes');
  const out = convolve(img, k, autoDivisor(k));
  const m = 4;
  const half = img.w / 2;
  return { left: meanAbs(out, m, m, half - m, img.h - m), right: meanAbs(out, half + m, m, img.w - m, img.h - m) };
}
export function meetsChallenge(c: Challenge, k: number[]): boolean {
  const { left, right } = challengeScore(k);
  return c === 'vertical' ? left >= 60 && left >= 3 * right : right >= 60 && right >= 3 * left;
}

// ---------------------------------------------------------------- pictures

type Shape =
  | { rect: [number, number, number, number]; v: number }
  | { circle: [number, number, number]; v: number }
  | { ellipse: [number, number, number, number]; v: number }
  | { poly: [number, number][]; v: number }
  | { line: [number, number, number, number, number]; v: number };

function inside(s: Shape, x: number, y: number): boolean {
  if ('rect' in s) {
    const [rx, ry, w, h] = s.rect;
    return x >= rx && x < rx + w && y >= ry && y < ry + h;
  }
  if ('circle' in s) {
    const [cx, cy, r] = s.circle;
    return (x - cx) ** 2 + (y - cy) ** 2 <= r * r;
  }
  if ('ellipse' in s) {
    const [cx, cy, rx, ry] = s.ellipse;
    return ((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2 <= 1;
  }
  if ('line' in s) {
    const [x1, y1, x2, y2, t] = s.line;
    const dx = x2 - x1;
    const dy = y2 - y1;
    const u = clamp(((x - x1) * dx + (y - y1) * dy) / (dx * dx + dy * dy || 1), 0, 1);
    return (x - x1 - u * dx) ** 2 + (y - y1 - u * dy) ** 2 <= (t / 2) ** 2;
  }
  const pts = s.poly;
  let hit = false;
  for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
    const [xi, yi] = pts[i];
    const [xj, yj] = pts[j];
    if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) hit = !hit;
  }
  return hit;
}

/** Paints shapes (later ones on top) with 3×3 sub-samples per pixel, so edges are smooth. */
function paint(w: number, h: number, bg: number | ((x: number, y: number) => number), shapes: Shape[]): Gray {
  const img = gray(w, h);
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      let s = 0;
      for (let j = 0; j < 3; j++)
        for (let i = 0; i < 3; i++) {
          const px = x + (i + 0.5) / 3;
          const py = y + (j + 0.5) / 3;
          let v = typeof bg === 'number' ? bg : bg(px, py);
          for (const sh of shapes) if (inside(sh, px, py)) v = sh.v;
          s += v;
        }
      img.data[y * w + x] = s / 9;
    }
  return img;
}

export type PictureKey = 'house' | 'cat' | 'stripes' | 'night';
export const PICTURES: Record<PictureKey, { name: string; emoji: string }> = {
  house: { name: 'House', emoji: '🏠' },
  cat: { name: 'Cat', emoji: '🐱' },
  stripes: { name: 'Stripes', emoji: '🦓' },
  night: { name: 'Noisy night', emoji: '🌙' },
};
export const PICTURE_KEYS = Object.keys(PICTURES) as PictureKey[];
export const SIZE = 64;

const cache = new Map<PictureKey, Gray>();

/** A built-in 64 × 64 picture. The same every time. */
export function picture(key: PictureKey): Gray {
  const hit = cache.get(key);
  if (hit) return hit;
  const S = SIZE;
  let img: Gray;
  switch (key) {
    case 'house':
      img = paint(S, S, (_x, y) => (y < 46 ? 190 + y * 0.6 : 110), [
        { circle: [52, 12, 7], v: 255 },
        { rect: [14, 28, 30, 20], v: 236 },
        { poly: [[10, 29], [29, 12], [48, 29]], v: 64 },
        { rect: [25, 36, 8, 12], v: 92 },
        { rect: [17, 32, 6, 6], v: 40 },
        { rect: [36, 32, 6, 6], v: 40 },
        { rect: [50, 30, 3, 16], v: 70 },
        { circle: [51.5, 26, 6], v: 130 },
      ]);
      break;
    case 'cat':
      img = paint(S, S, 214, [
        { poly: [[14, 26], [17, 6], [29, 17]], v: 88 },
        { poly: [[50, 26], [47, 6], [35, 17]], v: 88 },
        { ellipse: [32, 34, 21, 18], v: 88 },
        { ellipse: [24, 30, 5, 4], v: 245 },
        { ellipse: [40, 30, 5, 4], v: 245 },
        { ellipse: [24, 30, 1.6, 3.4], v: 16 },
        { ellipse: [40, 30, 1.6, 3.4], v: 16 },
        { poly: [[29, 38], [35, 38], [32, 41]], v: 200 },
        { line: [10, 38, 25, 40, 1.2], v: 240 },
        { line: [10, 44, 25, 42, 1.2], v: 240 },
        { line: [54, 38, 39, 40, 1.2], v: 240 },
        { line: [54, 44, 39, 42, 1.2], v: 240 },
      ]);
      break;
    case 'stripes': {
      const shapes: Shape[] = [];
      for (let x = 4; x < S / 2; x += 8) shapes.push({ rect: [x, 0, 4, S], v: 225 });
      shapes.push({ rect: [S / 2, 0, S / 2, S], v: 40 });
      for (let y = 4; y < S; y += 8) shapes.push({ rect: [S / 2, y, S / 2, 4], v: 225 });
      img = paint(S, S, 40, shapes);
      break;
    }
    case 'night': {
      const stars: Shape[] = [];
      const r = rng(41);
      for (let i = 0; i < 14; i++) stars.push({ circle: [r() * S, r() * 40, 0.9 + r() * 0.6], v: 250 });
      img = paint(S, S, (_x, y) => 24 + y * 0.5, [
        ...stars,
        { circle: [42, 22, 11], v: 228 },
        { circle: [38, 19, 2.5], v: 196 },
        { circle: [46, 27, 2], v: 200 },
        { poly: [[0, 64], [0, 50], [14, 42], [26, 50], [40, 44], [64, 54], [64, 64]], v: 12 },
      ]);
      const noise = rng(97);
      for (let i = 0; i < img.data.length; i++) img.data[i] = clamp(img.data[i] + gauss(noise, 0, 22), 0, 255);
      break;
    }
  }
  cache.set(key, img);
  return img;
}

/** How grainy a picture is: the average difference between each pixel and its right neighbour. */
export function grain(img: Gray): number {
  let s = 0;
  for (let y = 0; y < img.h; y++) for (let x = 0; x + 1 < img.w; x++) s += Math.abs(img.data[y * img.w + x + 1] - img.data[y * img.w + x]);
  return s / (img.h * (img.w - 1));
}

// ---------------------------------------------------------------- detection

/**
 * Face detection by template matching, the idea behind early detectors: slide a small
 * "face filter" over the scene and score how closely each window matches it
 * (a correlation from -1 to 1). Windows that score above a threshold become boxes.
 */
export const FACE = 15;

/** A cartoon face (light face, dark eyes and mouth) drawn into a `size` × `size` box. */
function faceShapes(ox: number, oy: number, o: { eyeDy?: number; smile?: boolean; skin?: number; size?: number } = {}): Shape[] {
  const s = (o.size ?? FACE) / FACE;
  const skin = o.skin ?? 222;
  const c = (FACE / 2) * s;
  const e = (o.eyeDy ?? 0) * s;
  const mouth: Shape[] = o.smile
    ? [
        { line: [ox + 4.5 * s, oy + 9.5 * s, ox + 7.5 * s, oy + 11.2 * s, 1.6 * s], v: 40 },
        { line: [ox + 7.5 * s, oy + 11.2 * s, ox + 10.5 * s, oy + 9.5 * s, 1.6 * s], v: 40 },
      ]
    : [{ line: [ox + 4.8 * s, oy + 10.6 * s, ox + 10.2 * s, oy + 10.6 * s, 1.6 * s], v: 40 }];
  return [
    { ellipse: [ox + c, oy + c, 6.8 * s, 7.2 * s], v: skin },
    { circle: [ox + 4.9 * s, oy + 5.6 * s + e, 1.5 * s], v: 30 },
    { circle: [ox + 10.1 * s, oy + 5.6 * s + e, 1.5 * s], v: 30 },
    ...mouth,
  ];
}

const faceCache: { t?: Gray } = {};
/** The face filter itself. */
export function faceTemplate(): Gray {
  return (faceCache.t ??= paint(FACE, FACE, 120, faceShapes(0, 0, { smile: true })));
}

export type Thing = { kind: 'face' | 'ball' | 'flower' | 'plug' | 'box'; x: number; y: number; label: string };
export const SCENE_W = 128;
export const SCENE_H = 72;

/** Where everything sits in the scene (top-left corners of 15 × 15 boxes). */
export const SCENE_THINGS: Thing[] = [
  { kind: 'face', x: 6, y: 8, label: 'a smiling face' },
  { kind: 'face', x: 40, y: 44, label: 'a face with a straight mouth' },
  { kind: 'face', x: 76, y: 10, label: 'a face with a darker skin tone' },
  { kind: 'face', x: 104, y: 46, label: 'a face looking up a little' },
  { kind: 'ball', x: 30, y: 12, label: 'a plain ball' },
  { kind: 'plug', x: 58, y: 24, label: 'a wall socket' },
  { kind: 'flower', x: 10, y: 48, label: 'a flower' },
  { kind: 'box', x: 74, y: 48, label: 'a box' },
];

let sceneCache: Gray | null = null;
export function scene(): Gray {
  if (sceneCache) return sceneCache;
  const shapes: Shape[] = [];
  for (const t of SCENE_THINGS) {
    const { x, y } = t;
    switch (t.kind) {
      case 'face': {
        const i = SCENE_THINGS.indexOf(t);
        shapes.push(...faceShapes(x, y, { smile: i === 0 || i === 3, skin: i === 2 ? 176 : 222, eyeDy: i === 3 ? -1 : 0 }));
        break;
      }
      case 'ball':
        shapes.push({ circle: [x + 7.5, y + 7.5, 6.8], v: 214 });
        break;
      case 'plug':
        // A socket: two dark holes over a dark slot. People see faces in these too!
        shapes.push({ rect: [x + 1, y + 1, 13, 13], v: 214 }, { rect: [x + 3.6, y + 4, 2.4, 3.2], v: 46 }, { rect: [x + 9, y + 4, 2.4, 3.2], v: 46 }, { circle: [x + 7.5, y + 10.6, 1.6], v: 46 });
        break;
      case 'flower':
        for (let a = 0; a < 6; a++) shapes.push({ circle: [x + 7.5 + 4 * Math.cos((a * Math.PI) / 3), y + 7.5 + 4 * Math.sin((a * Math.PI) / 3), 3], v: 220 });
        shapes.push({ circle: [x + 7.5, y + 7.5, 2.2], v: 70 });
        break;
      case 'box':
        shapes.push({ rect: [x + 1, y + 2, 13, 11], v: 200 }, { line: [x + 1, y + 7.5, x + 14, y + 7.5, 1.2], v: 120 });
        break;
    }
  }
  const img = paint(SCENE_W, SCENE_H, (x, y) => 100 + 30 * Math.sin(x / 23) + y * 0.3, shapes);
  const r = rng(5);
  for (let i = 0; i < img.data.length; i++) img.data[i] = clamp(img.data[i] + gauss(r, 0, 5), 0, 255);
  return (sceneCache = img);
}

/** Correlation between the template and the window whose top-left corner is (x, y): 1 is a perfect match. */
function ncc(img: Gray, t: Gray, x: number, y: number, tMean: number, tNorm: number): number {
  let m = 0;
  for (let j = 0; j < t.h; j++) for (let i = 0; i < t.w; i++) m += img.data[(y + j) * img.w + x + i];
  m /= t.w * t.h;
  let num = 0;
  let den = 0;
  for (let j = 0; j < t.h; j++)
    for (let i = 0; i < t.w; i++) {
      const a = img.data[(y + j) * img.w + x + i] - m;
      num += a * (t.data[j * t.w + i] - tMean);
      den += a * a;
    }
  return den > 0 ? num / (Math.sqrt(den) * tNorm) : 0;
}

export type ScoreMap = { w: number; h: number; data: Float32Array };

/** The match score for every window position (top-left corners). */
export function matchScores(img: Gray = scene(), t: Gray = faceTemplate()): ScoreMap {
  const w = img.w - t.w + 1;
  const h = img.h - t.h + 1;
  const tMean = t.data.reduce((a, b) => a + b, 0) / t.data.length;
  const tNorm = Math.sqrt(t.data.reduce((a, b) => a + (b - tMean) ** 2, 0));
  const data = new Float32Array(w * h);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) data[y * w + x] = ncc(img, t, x, y, tMean, tNorm);
  return { w, h, data };
}

export type Box = { x: number; y: number; score: number };

/** Boxes above the threshold, keeping only the best one in each neighbourhood. */
export function detect(scores: ScoreMap, threshold: number, radius = 6): Box[] {
  const cands: Box[] = [];
  for (let y = 0; y < scores.h; y++)
    for (let x = 0; x < scores.w; x++) {
      const s = scores.data[y * scores.w + x];
      if (s >= threshold) cands.push({ x, y, score: s });
    }
  cands.sort((a, b) => b.score - a.score);
  const kept: Box[] = [];
  for (const c of cands) if (kept.every((k) => Math.abs(k.x - c.x) > radius || Math.abs(k.y - c.y) > radius)) kept.push(c);
  return kept;
}

/** Compares boxes with where the faces really are. */
export function grade(boxes: Box[], things: Thing[] = SCENE_THINGS, near = 4) {
  const faces = things.filter((t) => t.kind === 'face');
  const found = new Set<number>();
  const falseAlarms: Box[] = [];
  for (const b of boxes) {
    const i = faces.findIndex((f, j) => !found.has(j) && Math.abs(f.x - b.x) <= near && Math.abs(f.y - b.y) <= near);
    if (i >= 0) found.add(i);
    else falseAlarms.push(b);
  }
  return { found: found.size, missed: faces.length - found.size, falseAlarms: falseAlarms.length, faces: faces.length, falseBoxes: falseAlarms };
}

/** The best score inside each thing's box: how face-like the filter thinks it is. */
export function thingScores(scores: ScoreMap, things: Thing[] = SCENE_THINGS, near = 3): number[] {
  return things.map((t) => {
    let best = -1;
    for (let y = Math.max(0, t.y - near); y <= Math.min(scores.h - 1, t.y + near); y++)
      for (let x = Math.max(0, t.x - near); x <= Math.min(scores.w - 1, t.x + near); x++) best = Math.max(best, scores.data[y * scores.w + x]);
    return best;
  });
}
