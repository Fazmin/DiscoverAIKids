// World 8 "AI the Artist": a picture-making demo. A picture drawn in code is hidden
// under soft static; each "clean-up step" removes some static and sharpens the shapes,
// from blurry blobs to a clear picture. It shows the idea behind many picture-making
// AIs without running one: the final picture was always there, drawn by people in code.

import { rng } from './random';

export type SceneKind = 'house' | 'cat';
export const SCENES: SceneKind[] = ['house', 'cat'];

type RGB = [number, number, number];
type Shape = { hit: (x: number, y: number) => boolean; color: RGB };

const hex = (h: string): RGB => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];

const circle = (cx: number, cy: number, r: number) => (x: number, y: number) => (x - cx) ** 2 + (y - cy) ** 2 <= r * r;
const rect = (x0: number, y0: number, x1: number, y1: number) => (x: number, y: number) => x >= x0 && x <= x1 && y >= y0 && y <= y1;
const ellipse = (cx: number, cy: number, rx: number, ry: number) => (x: number, y: number) => ((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2 <= 1;

function triangle(ax: number, ay: number, bx: number, by: number, cx: number, cy: number) {
  const side = (px: number, py: number, qx: number, qy: number, x: number, y: number) => (qx - px) * (y - py) - (qy - py) * (x - px);
  return (x: number, y: number) => {
    const d1 = side(ax, ay, bx, by, x, y);
    const d2 = side(bx, by, cx, cy, x, y);
    const d3 = side(cx, cy, ax, ay, x, y);
    return !((d1 < 0 || d2 < 0 || d3 < 0) && (d1 > 0 || d2 > 0 || d3 > 0));
  };
}

/** A thick line from (ax, ay) to (bx, by). */
function line(ax: number, ay: number, bx: number, by: number, width: number) {
  return (x: number, y: number) => {
    const dx = bx - ax;
    const dy = by - ay;
    const t = Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy)));
    return (x - ax - t * dx) ** 2 + (y - ay - t * dy) ** 2 <= (width / 2) ** 2;
  };
}

/** Shapes in drawing order, in a 480 × 320 space (later shapes paint over earlier ones). */
function sceneShapes(kind: SceneKind): { background: (x: number, y: number) => RGB; shapes: Shape[] } {
  if (kind === 'house') {
    const sky = hex('#bfe6fb');
    const skyLow = hex('#e6f6ff');
    return {
      background: (_x, y) => {
        if (y > 220) return y > 290 ? hex('#4fae5a') : hex('#6cc46c');
        const t = y / 220;
        return [0, 1, 2].map((i) => Math.round(sky[i] + (skyLow[i] - sky[i]) * t)) as RGB;
      },
      shapes: [
        { hit: circle(396, 64, 38), color: hex('#ffcf3d') },
        { hit: (x, y) => circle(232, 50, 20)(x, y) || circle(258, 42, 26)(x, y) || circle(286, 52, 18)(x, y) || rect(232, 50, 286, 70)(x, y), color: hex('#ffffff') },
        { hit: rect(322, 160, 340, 252), color: hex('#8b5a2b') },
        { hit: circle(331, 138, 46), color: hex('#2f9e44') },
        { hit: circle(306, 160, 26), color: hex('#2f9e44') },
        { hit: circle(358, 158, 28), color: hex('#37b24d') },
        { hit: rect(104, 140, 248, 256), color: hex('#f4a261') },
        { hit: triangle(84, 142, 176, 70, 268, 142), color: hex('#c8553d') },
        { hit: rect(158, 186, 194, 256), color: hex('#7a4b2a') },
        { hit: rect(118, 160, 148, 190), color: hex('#5c4033') },
        { hit: rect(121, 163, 145, 187), color: hex('#fff3b0') },
        { hit: rect(208, 160, 238, 190), color: hex('#5c4033') },
        { hit: rect(211, 163, 235, 187), color: hex('#fff3b0') },
      ],
    };
  }
  const dark = hex('#2b2d42');
  return {
    background: () => hex('#efe4ff'),
    shapes: [
      { hit: triangle(140, 150, 160, 40, 230, 110), color: hex('#f08c00') },
      { hit: triangle(340, 150, 320, 40, 250, 110), color: hex('#f08c00') },
      { hit: triangle(160, 128, 168, 70, 208, 108), color: hex('#ffc9c9') },
      { hit: triangle(320, 128, 312, 70, 272, 108), color: hex('#ffc9c9') },
      { hit: ellipse(240, 182, 118, 104), color: hex('#ffa94d') },
      { hit: ellipse(240, 222, 52, 38), color: hex('#ffe8cc') },
      { hit: ellipse(196, 166, 17, 22), color: dark },
      { hit: ellipse(284, 166, 17, 22), color: dark },
      { hit: circle(201, 158, 6), color: hex('#ffffff') },
      { hit: circle(289, 158, 6), color: hex('#ffffff') },
      { hit: triangle(226, 202, 254, 202, 240, 218), color: hex('#f783ac') },
      {
        hit: (x, y) =>
          line(240, 216, 240, 226, 5)(x, y) ||
          line(240, 226, 230, 233, 5)(x, y) ||
          line(230, 233, 220, 227, 5)(x, y) ||
          line(240, 226, 250, 233, 5)(x, y) ||
          line(250, 233, 260, 227, 5)(x, y),
        color: dark,
      },
      {
        hit: (x, y) =>
          line(178, 210, 108, 198, 4)(x, y) ||
          line(178, 220, 106, 226, 4)(x, y) ||
          line(302, 210, 372, 198, 4)(x, y) ||
          line(302, 220, 374, 226, 4)(x, y),
        color: dark,
      },
    ],
  };
}

/** The clear picture as RGBA pixels (2 × 2 samples per pixel for smooth edges). */
export function scenePixels(kind: SceneKind, w = 480, h = 320): Uint8ClampedArray {
  const { background, shapes } = sceneShapes(kind);
  const sx = 480 / w;
  const sy = 320 / h;
  const out = new Uint8ClampedArray(w * h * 4);
  const offs = [0.25, 0.75];
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      let r = 0;
      let g = 0;
      let b = 0;
      for (const oy of offs) {
        for (const ox of offs) {
          const px = (x + ox) * sx;
          const py = (y + oy) * sy;
          let c = background(px, py);
          for (const s of shapes) if (s.hit(px, py)) c = s.color;
          r += c[0];
          g += c[1];
          b += c[2];
        }
      }
      const i = (y * w + x) * 4;
      out[i] = r / 4;
      out[i + 1] = g / 4;
      out[i + 2] = b / 4;
      out[i + 3] = 255;
    }
  }
  return out;
}

/** Soft static: gentle grey-lilac dots in small blocks, never pure black or white. */
export function noisePixels(w: number, h: number, seed = 1, block = 3): Uint8ClampedArray {
  const rand = rng(seed);
  const bw = Math.ceil(w / block);
  const bh = Math.ceil(h / block);
  const cells = Array.from({ length: bw * bh }, () => [rand(), rand()]);
  const out = new Uint8ClampedArray(w * h * 4);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const [v, tint] = cells[Math.floor(y / block) * bw + Math.floor(x / block)];
      const grey = 95 + v * 100;
      const i = (y * w + x) * 4;
      out[i] = grey + (tint - 0.5) * 20;
      out[i + 1] = grey - 6;
      out[i + 2] = grey + 12;
      out[i + 3] = 255;
    }
  }
  return out;
}

/** A blurred copy: averaged over `size`-pixel blocks, then smoothly stretched back. */
export function blurred(src: Uint8ClampedArray, w: number, h: number, size: number): Uint8ClampedArray {
  if (size <= 1) return src.slice();
  const gw = Math.ceil(w / size);
  const gh = Math.ceil(h / size);
  const grid = new Float32Array(gw * gh * 3);
  const n = new Float32Array(gw * gh);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const g = Math.floor(y / size) * gw + Math.floor(x / size);
      const i = (y * w + x) * 4;
      grid[g * 3] += src[i];
      grid[g * 3 + 1] += src[i + 1];
      grid[g * 3 + 2] += src[i + 2];
      n[g] += 1;
    }
  }
  for (let g = 0; g < gw * gh; g++) for (let c = 0; c < 3; c++) grid[g * 3 + c] /= n[g] || 1;
  const out = new Uint8ClampedArray(w * h * 4);
  for (let y = 0; y < h; y++) {
    const gy = Math.min(gh - 1, Math.max(0, (y + 0.5) / size - 0.5));
    const y0 = Math.floor(gy);
    const y1 = Math.min(gh - 1, y0 + 1);
    const fy = gy - y0;
    for (let x = 0; x < w; x++) {
      const gx = Math.min(gw - 1, Math.max(0, (x + 0.5) / size - 0.5));
      const x0 = Math.floor(gx);
      const x1 = Math.min(gw - 1, x0 + 1);
      const fx = gx - x0;
      const i = (y * w + x) * 4;
      for (let c = 0; c < 3; c++) {
        const a = grid[(y0 * gw + x0) * 3 + c] * (1 - fx) + grid[(y0 * gw + x1) * 3 + c] * fx;
        const b = grid[(y1 * gw + x0) * 3 + c] * (1 - fx) + grid[(y1 * gw + x1) * 3 + c] * fx;
        out[i + c] = a * (1 - fy) + b * fy;
      }
      out[i + 3] = 255;
    }
  }
  return out;
}

/** How much of the picture shows after `step` of `steps` clean-up steps (0 → 1). */
export const clarity = (step: number, steps: number) => Math.min(1, Math.max(0, step / steps)) ** 1.15;

/** How blurry the shapes still are after `step` steps, as a block size in pixels. */
export const blurSize = (step: number, steps: number) => Math.max(1, Math.round(1 + 26 * (1 - Math.min(1, step / steps)) ** 1.6));

/**
 * One frame of the demo: static mixed with a blurred picture. Step 0 is pure static;
 * the last step is the clear picture.
 */
export function denoiseFrame(picture: Uint8ClampedArray, noise: Uint8ClampedArray, w: number, h: number, step: number, steps: number): Uint8ClampedArray {
  if (step <= 0) return noise.slice();
  if (step >= steps) return picture.slice();
  const a = clarity(step, steps);
  const soft = blurred(picture, w, h, blurSize(step, steps));
  const out = new Uint8ClampedArray(w * h * 4);
  for (let i = 0; i < out.length; i += 4) {
    out[i] = noise[i] + (soft[i] - noise[i]) * a;
    out[i + 1] = noise[i + 1] + (soft[i + 1] - noise[i + 1]) * a;
    out[i + 2] = noise[i + 2] + (soft[i + 2] - noise[i + 2]) * a;
    out[i + 3] = 255;
  }
  return out;
}

/** Average colour difference between two images (0 = the same). */
export function difference(a: Uint8ClampedArray, b: Uint8ClampedArray): number {
  let sum = 0;
  for (let i = 0; i < a.length; i += 4) sum += Math.abs(a[i] - b[i]) + Math.abs(a[i + 1] - b[i + 1]) + Math.abs(a[i + 2] - b[i + 2]);
  return sum / ((a.length / 4) * 3);
}
