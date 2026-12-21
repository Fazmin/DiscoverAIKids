import { describe, expect, it } from 'vitest';
import { SCENES, blurSize, denoiseFrame, difference, noisePixels, scenePixels } from './denoise';

const W = 120;
const H = 80;

describe('noise to picture (World 8)', () => {
  it('starts as pure static and ends as the clear picture', () => {
    const pic = scenePixels('house', W, H);
    const noise = noisePixels(W, H, 8);
    expect(difference(denoiseFrame(pic, noise, W, H, 0, 10), noise)).toBe(0);
    expect(difference(denoiseFrame(pic, noise, W, H, 10, 10), pic)).toBe(0);
  });

  it('gets closer to the picture with every clean-up step', () => {
    for (const kind of SCENES) {
      const pic = scenePixels(kind, W, H);
      const noise = noisePixels(W, H, 3);
      const diffs = Array.from({ length: 11 }, (_, s) => difference(denoiseFrame(pic, noise, W, H, s, 10), pic));
      for (let s = 1; s < diffs.length; s++) expect(diffs[s], `${kind} step ${s}`).toBeLessThan(diffs[s - 1]);
    }
  });

  it('goes from blurry shapes to sharp ones', () => {
    const sizes = Array.from({ length: 11 }, (_, s) => blurSize(s, 10));
    expect(sizes[0]).toBeGreaterThan(20);
    expect(sizes[10]).toBe(1);
    for (let s = 1; s < sizes.length; s++) expect(sizes[s]).toBeLessThanOrEqual(sizes[s - 1]);
  });

  it('uses soft static: the same every time, with no pure black or white', () => {
    const a = noisePixels(W, H, 5);
    expect(Array.from(noisePixels(W, H, 5))).toEqual(Array.from(a));
    let lo = 255;
    let hi = 0;
    for (let i = 0; i < a.length; i += 4) {
      lo = Math.min(lo, a[i], a[i + 1], a[i + 2]);
      hi = Math.max(hi, a[i], a[i + 1], a[i + 2]);
    }
    expect(lo).toBeGreaterThan(60);
    expect(hi).toBeLessThan(220);
  });

  it('draws two different pictures', () => {
    expect(difference(scenePixels('house', W, H), scenePixels('cat', W, H))).toBeGreaterThan(20);
  });
});
