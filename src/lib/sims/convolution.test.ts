import { describe, expect, it } from 'vitest';
import {
  KERNELS,
  PICTURE_KEYS,
  SCENE_THINGS,
  autoDivisor,
  convolve,
  detect,
  grade,
  grain,
  isEdgeKernel,
  matchScores,
  meetsChallenge,
  picture,
  pixelWork,
  shown,
  thingScores,
  toRGBA,
} from './convolution';

describe('convolution (Lab 6)', () => {
  it('draws every picture the same way each time, inside 0..255', () => {
    for (const k of PICTURE_KEYS) {
      const img = picture(k);
      expect(img.w * img.h).toBe(img.data.length);
      expect(Math.min(...img.data)).toBeGreaterThanOrEqual(0);
      expect(Math.max(...img.data)).toBeLessThanOrEqual(255);
    }
  });

  it('leaves a picture unchanged with the identity kernel', () => {
    const img = picture('cat');
    const out = convolve(img, KERNELS.identity.k, 1);
    expect(Array.from(out.data)).toEqual(Array.from(img.data));
  });

  it('shows its working for one output pixel', () => {
    const img = picture('house');
    const out = convolve(img, KERNELS.edgeX.k, 1);
    for (const [x, y] of [
      [0, 0],
      [20, 30],
      [63, 63],
    ]) {
      const w = pixelWork(img, KERNELS.edgeX.k, 1, x, y);
      expect(w.products).toHaveLength(9);
      expect(w.value).toBeCloseTo(out.data[y * img.w + x], 3);
      expect(w.sum).toBeCloseTo(w.products.reduce((a, b) => a + b, 0), 6);
    }
  });

  it('blurs away noise and sharpening adds it', () => {
    const night = picture('night');
    expect(grain(convolve(night, KERNELS.blur.k, KERNELS.blur.div))).toBeLessThan(grain(night) / 2);
    expect(grain(convolve(night, KERNELS.sharpen.k, 1))).toBeGreaterThan(grain(night) * 2);
  });

  it('edge kernels add up to zero, so flat areas become black', () => {
    for (const k of ['edgeX', 'edgeY', 'outline'] as const) expect(isEdgeKernel(KERNELS[k].k)).toBe(true);
    expect(isEdgeKernel(KERNELS.blur.k)).toBe(false);
    expect(shown(-200, true)).toBe(200);
    expect(shown(-200, false)).toBe(0);
    expect(shown(400, false)).toBe(255);
  });

  it('uses the sum of a custom kernel as its divisor only when it is above zero', () => {
    expect(autoDivisor([1, 1, 1, 1, 1, 1, 1, 1, 1])).toBe(9);
    expect(autoDivisor(KERNELS.edgeX.k)).toBe(1);
    expect(autoDivisor([-1, -1, -1, 0, 0, 0, 0, 0, 0])).toBe(1);
  });

  it('judges the edge challenges: edge x finds up-and-down edges, edge y side-to-side ones', () => {
    expect(meetsChallenge('vertical', KERNELS.edgeX.k)).toBe(true);
    expect(meetsChallenge('horizontal', KERNELS.edgeX.k)).toBe(false);
    expect(meetsChallenge('horizontal', KERNELS.edgeY.k)).toBe(true);
    expect(meetsChallenge('vertical', KERNELS.edgeY.k)).toBe(false);
    // A simpler hand-made kernel works too; blurring and outlining don't.
    expect(meetsChallenge('vertical', [0, 0, 0, -1, 0, 1, 0, 0, 0])).toBe(true);
    expect(meetsChallenge('vertical', KERNELS.blur.k)).toBe(false);
    expect(meetsChallenge('vertical', KERNELS.outline.k)).toBe(false);
  });

  it('makes canvas pixels at any scale', () => {
    const img = picture('stripes');
    expect(toRGBA(img, false, 2).length).toBe(img.w * 2 * img.h * 2 * 4);
  });
});

describe('face detection by template matching (Lab 6)', () => {
  const scores = matchScores();
  const perThing = thingScores(scores);
  const faceScores = perThing.filter((_, i) => SCENE_THINGS[i].kind === 'face');
  const otherScores = perThing.filter((_, i) => SCENE_THINGS[i].kind !== 'face');

  it('scores every face above every non-face', () => {
    expect(Math.min(...faceScores)).toBeGreaterThan(Math.max(...otherScores) + 0.08);
  });

  it('has a threshold that finds every face with no false alarms', () => {
    const g = grade(detect(scores, 0.75));
    expect(g).toMatchObject({ found: 4, missed: 0, falseAlarms: 0 });
  });

  it('trades misses for false alarms as the threshold moves', () => {
    const low = grade(detect(scores, 0.4));
    expect(low.found).toBe(4);
    expect(low.falseAlarms).toBeGreaterThan(0);
    const high = grade(detect(scores, 0.9));
    expect(high.missed).toBeGreaterThan(0);
    expect(high.falseAlarms).toBe(0);
  });

  it('is fooled most by the wall socket (it looks like a face)', () => {
    const socket = perThing[SCENE_THINGS.findIndex((t) => t.kind === 'plug')];
    expect(socket).toBe(Math.max(...otherScores));
  });
});
