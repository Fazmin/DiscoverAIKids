/**
 * Lab 9 "Generative AI": a picture-making demo of diffusion, the idea behind many
 * image generators. It is honest about what it is: there is no trained network. The
 * "model" is a cheat sheet of pictures drawn in code (one per prompt), and its guess of
 * the finished picture is blurry when the image is noisy and sharp near the end, which
 * is roughly how a real model's guesses behave.
 *
 * The steps are real diffusion maths (a deterministic "DDIM" sampler), on a simple
 * schedule where the noise level falls in equal steps. With ᾱ the picture's share at
 * noise level t:
 *   x_t = √ᾱ_t · picture + √(1 − ᾱ_t) · noise
 *   predicted noise ε̂ = (x_t − √ᾱ_t · guess) / √(1 − ᾱ_t)
 *   next image   x_{t−1} = √ᾱ_{t−1} · guess + √(1 − ᾱ_{t−1}) · ε̂
 * Images are RGB floats in [−1, 1], row by row.
 */

import { gauss, rng } from './random';

export type PromptId = 'boat' | 'mountains' | 'city' | 'balloon';
export const PROMPTS: { id: PromptId; text: string }[] = [
  { id: 'boat', text: 'a red sailboat at sunset' },
  { id: 'mountains', text: 'snowy mountains, blue sky' },
  { id: 'city', text: 'a city skyline at night' },
  { id: 'balloon', text: 'a hot-air balloon over hills' },
];
export const isPrompt = (v: unknown): v is PromptId => PROMPTS.some((p) => p.id === v);

export const IMG_W = 160;
export const IMG_H = 104;

type RGB = [number, number, number];
type Painter = (u: number, v: number) => RGB;

const hex = (h: string): RGB => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
const mix = (a: RGB, b: RGB, t: number): RGB => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
// Shapes in picture coordinates: u across (0–1), v down (0–1), with u scaled by the aspect ratio.
const AR = IMG_W / IMG_H;
const inCircle = (u: number, v: number, cx: number, cy: number, r: number) => ((u - cx) * AR) ** 2 + (v - cy) ** 2 <= r * r;
const inRect = (u: number, v: number, x0: number, y0: number, x1: number, y1: number) => u >= x0 && u <= x1 && v >= y0 && v <= y1;
function inTriangle(u: number, v: number, a: [number, number], b: [number, number], c: [number, number]) {
  const side = (p: [number, number], q: [number, number]) => (q[0] - p[0]) * (v - p[1]) - (q[1] - p[1]) * (u - p[0]);
  const d1 = side(a, b);
  const d2 = side(b, c);
  const d3 = side(c, a);
  return !((d1 < 0 || d2 < 0 || d3 < 0) && (d1 > 0 || d2 > 0 || d3 > 0));
}

/** The cheat-sheet picture for a prompt. The seed moves things around a little. */
function painter(id: PromptId, seed: number): Painter {
  const r = rng(seed * 7919 + PROMPTS.findIndex((p) => p.id === id) * 104729 + 1);
  const pick = (lo: number, hi: number) => lo + (hi - lo) * r();
  if (id === 'boat') {
    const sunX = pick(0.15, 0.85);
    const boatX = Math.abs(sunX - 0.5) < 0.12 ? (sunX < 0.5 ? 0.7 : 0.3) : pick(0.3, 0.7);
    const top = hex('#ff9a5a');
    const low = hex('#ffd38a');
    const sea = hex('#2f6db3');
    const seaLow = hex('#1f4f8a');
    return (u, v) => {
      let c: RGB = v < 0.62 ? mix(top, low, v / 0.62) : mix(sea, seaLow, (v - 0.62) / 0.38);
      if (inCircle(u, v, sunX, 0.5, 0.14) && v < 0.62) c = hex('#fff1a8');
      if (v >= 0.62 && Math.abs(u - sunX) < 0.06 * (1 - (v - 0.62) * 1.5) && Math.floor(v * 40) % 2 === 0) c = hex('#ffcf73');
      if (inTriangle(u, v, [boatX - 0.01, 0.24], [boatX - 0.01, 0.6], [boatX - 0.13, 0.6])) c = hex('#fff7ea');
      if (inTriangle(u, v, [boatX + 0.01, 0.32], [boatX + 0.01, 0.6], [boatX + 0.09, 0.6])) c = hex('#f3e6d0');
      if (inRect(u, v, boatX - 0.012, 0.22, boatX + 0.012, 0.64)) c = hex('#5a3a22');
      if (inRect(u, v, boatX - 0.16, 0.62, boatX + 0.13, 0.7) && u > boatX - 0.16 + (v - 0.62) * 0.9 && u < boatX + 0.13 - (v - 0.62) * 0.9) c = hex('#c8302f');
      return c;
    };
  }
  if (id === 'mountains') {
    const peaks = [pick(0.18, 0.32), pick(0.45, 0.58), pick(0.7, 0.86)];
    const heights = [pick(0.25, 0.4), pick(0.12, 0.24), pick(0.28, 0.42)];
    const cloudX = pick(0.1, 0.9);
    const sky = hex('#4aa3e8');
    const skyLow = hex('#bfe3ff');
    return (u, v) => {
      let c: RGB = mix(sky, skyLow, v);
      if (inCircle(u, v, cloudX, 0.16, 0.06) || inCircle(u, v, cloudX + 0.06, 0.14, 0.07) || inCircle(u, v, cloudX + 0.12, 0.17, 0.05)) c = hex('#ffffff');
      peaks.forEach((px, i) => {
        const h = heights[i];
        const halfW = 0.24;
        if (inTriangle(u, v, [px, h], [px - halfW, 0.8], [px + halfW, 0.8])) {
          c = i === 1 ? hex('#6c6f9e') : hex('#585b8c');
          if (v < h + (0.8 - h) * 0.28) c = hex('#f4f7ff');
        }
      });
      if (v > 0.78) c = mix(hex('#4caf50'), hex('#2e7d32'), (v - 0.78) / 0.22);
      return c;
    };
  }
  if (id === 'city') {
    const n = 7;
    const tops = Array.from({ length: n }, () => pick(0.3, 0.68));
    const lit = Array.from({ length: n * 40 }, () => r() < 0.55);
    const moonX = pick(0.12, 0.88);
    const sky = hex('#101536');
    const skyLow = hex('#2b2f6b');
    return (u, v) => {
      let c: RGB = mix(sky, skyLow, v);
      if (inCircle(u, v, moonX, 0.18, 0.1) && !inCircle(u, v, moonX + 0.035, 0.15, 0.085)) c = hex('#fff4c2');
      const b = Math.min(n - 1, Math.floor(u * n));
      const left = b / n + 0.012;
      const right = (b + 1) / n - 0.012;
      if (u > left && u < right && v > tops[b]) {
        c = b % 2 ? hex('#262a4f') : hex('#31365f');
        const wx = Math.floor((u - left) / ((right - left) / 3));
        const wy = Math.floor((v - tops[b]) / 0.07);
        const fu = ((u - left) / ((right - left) / 3)) % 1;
        const fv = ((v - tops[b]) / 0.07) % 1;
        if (fu > 0.3 && fu < 0.75 && fv > 0.3 && fv < 0.75 && v < 0.94 && lit[b * 40 + wy * 3 + wx]) c = hex('#ffd25e');
      }
      if (v > 0.95) c = hex('#14182f');
      return c;
    };
  }
  // balloon
  const bx = pick(0.3, 0.7);
  const by = pick(0.26, 0.36);
  const sky = hex('#9ed8ff');
  const skyLow = hex('#e9f7ff');
  const stripes = [hex('#e63946'), hex('#ffb703')];
  return (u, v) => {
    let c: RGB = mix(sky, skyLow, v);
    if (inCircle(u, v, 0.25, 1.1, 0.5)) c = hex('#7cc36b');
    if (inCircle(u, v, 0.8, 1.15, 0.5)) c = hex('#5fae55');
    if (inCircle(u, v, bx, by, 0.2)) c = stripes[Math.floor(((u - bx) * AR + 0.2) / 0.08) % 2];
    if (inTriangle(u, v, [bx - 0.09, by + 0.14], [bx + 0.09, by + 0.14], [bx, by + 0.28]) && !inCircle(u, v, bx, by, 0.2)) c = hex('#e63946');
    if (inRect(u, v, bx - 0.025, by + 0.3, bx + 0.025, by + 0.36)) c = hex('#8b5a2b');
    if (Math.abs(u - (bx - 0.02)) < 0.003 && v > by + 0.26 && v < by + 0.3) c = hex('#5a3a22');
    if (Math.abs(u - (bx + 0.02)) < 0.003 && v > by + 0.26 && v < by + 0.3) c = hex('#5a3a22');
    return c;
  };
}

/** The clear picture for a prompt, as floats in [−1, 1] (2 × 2 samples per pixel). */
export function drawPrompt(id: PromptId, seed: number, w = IMG_W, h = IMG_H): Float32Array {
  const paint = painter(id, seed);
  const out = new Float32Array(w * h * 3);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      let r = 0;
      let g = 0;
      let b = 0;
      for (const oy of [0.25, 0.75]) {
        for (const ox of [0.25, 0.75]) {
          const c = paint((x + ox) / w, (y + oy) / h);
          r += c[0];
          g += c[1];
          b += c[2];
        }
      }
      const i = (y * w + x) * 3;
      out[i] = r / 510 - 1;
      out[i + 1] = g / 510 - 1;
      out[i + 2] = b / 510 - 1;
    }
  }
  return out;
}

/** Gaussian noise, the starting point. The same seed always gives the same noise. */
export function gaussianNoise(seed: number, w = IMG_W, h = IMG_H): Float32Array {
  const rand = rng(seed * 31 + 7);
  const out = new Float32Array(w * h * 3);
  for (let i = 0; i < out.length; i++) out[i] = gauss(rand);
  return out;
}

/**
 * ᾱ at noise level t of T: 1 at t = 0 (all picture), 0 at t = T (all noise). The noise
 * level √(1 − ᾱ) falls in equal steps, t / T, so the picture appears steadily.
 */
export function alphaBar(t: number, T: number): number {
  const sigma = Math.min(1, Math.max(0, t / T));
  return 1 - sigma * sigma;
}

/** How blurry the "model's" guess is at noise level t (a box-blur radius in pixels). */
export function guessBlur(t: number, T: number): number {
  if (t <= 1) return 0;
  return Math.round(14 * ((t - 1) / (T - 1)) ** 1.5);
}

/** Box blur, applied twice in each direction (close to a Gaussian blur). */
export function blur(src: Float32Array, w: number, h: number, radius: number): Float32Array {
  if (radius <= 0) return src.slice();
  const a = src.slice();
  const b = new Float32Array(src.length);
  const pass = (from: Float32Array, to: Float32Array, horizontal: boolean) => {
    const len = horizontal ? w : h;
    const lines = horizontal ? h : w;
    for (let line = 0; line < lines; line++) {
      for (let c = 0; c < 3; c++) {
        const at = (k: number) => {
          const kk = Math.min(len - 1, Math.max(0, k));
          return ((horizontal ? line * w + kk : kk * w + line) * 3) + c;
        };
        let sum = 0;
        for (let k = -radius; k <= radius; k++) sum += from[at(k)];
        for (let k = 0; k < len; k++) {
          to[at(k)] = sum / (2 * radius + 1);
          sum += from[at(k + radius + 1)] - from[at(k - radius)];
        }
      }
    }
  };
  for (let rep = 0; rep < 2; rep++) {
    pass(a, b, true);
    pass(b, a, false);
  }
  return a;
}

export type Frame = {
  /** The image after this many steps. */
  image: Float32Array;
  /** The "model's" guess of the finished picture, made from this image. */
  guess: Float32Array;
  /** The noise it predicts is in this image, at full strength (ε̂). */
  noise: Float32Array;
  /** √(1 − ᾱ): how much of the image is still noise, 1 → 0. */
  noiseLevel: number;
};

/** Every frame of one run: frames[k] is the state after k clean-up steps (0…T). */
export function runDiffusion(prompt: PromptId, seed: number, T = 10, w = IMG_W, h = IMG_H): Frame[] {
  const target = drawPrompt(prompt, seed, w, h);
  let x = gaussianNoise(seed, w, h);
  const frames: Frame[] = [];
  for (let k = 0; k < T; k++) {
    const t = T - k;
    const ab = alphaBar(t, T);
    const abNext = alphaBar(t - 1, T);
    const guess = blur(target, w, h, guessBlur(t, T));
    const noise = new Float32Array(x.length);
    const keep = Math.sqrt(ab);
    const left = Math.sqrt(1 - ab);
    for (let i = 0; i < x.length; i++) noise[i] = (x[i] - keep * guess[i]) / left;
    frames.push({ image: x, guess, noise, noiseLevel: left });
    const next = new Float32Array(x.length);
    const keepNext = Math.sqrt(abNext);
    const leftNext = Math.sqrt(1 - abNext);
    for (let i = 0; i < x.length; i++) next[i] = keepNext * guess[i] + leftNext * noise[i];
    x = next;
  }
  frames.push({ image: x, guess: x, noise: new Float32Array(x.length), noiseLevel: 0 });
  return frames;
}

/** Average squared difference between two images. */
export function meanSquared(a: Float32Array, b: Float32Array): number {
  let s = 0;
  for (let i = 0; i < a.length; i++) s += (a[i] - b[i]) ** 2;
  return s / a.length;
}

/** Correlation between two images (1 = same pattern). */
export function correlation(a: Float32Array, b: Float32Array): number {
  let ma = 0;
  let mb = 0;
  for (let i = 0; i < a.length; i++) {
    ma += a[i];
    mb += b[i];
  }
  ma /= a.length;
  mb /= b.length;
  let ab = 0;
  let aa = 0;
  let bb = 0;
  for (let i = 0; i < a.length; i++) {
    ab += (a[i] - ma) * (b[i] - mb);
    aa += (a[i] - ma) ** 2;
    bb += (b[i] - mb) ** 2;
  }
  return ab / Math.sqrt(aa * bb || 1);
}

/** RGBA pixels for a canvas. Pictures map [−1, 1] to 0–255; noise is shown softened around grey. */
export function toPixels(img: Float32Array, kind: 'image' | 'noise' = 'image'): Uint8ClampedArray {
  const n = img.length / 3;
  const out = new Uint8ClampedArray(n * 4);
  for (let p = 0; p < n; p++) {
    for (let c = 0; c < 3; c++) {
      const v = img[p * 3 + c];
      out[p * 4 + c] = kind === 'image' ? (v + 1) * 127.5 : 128 + v * 38;
    }
    out[p * 4 + 3] = 255;
  }
  return out;
}
