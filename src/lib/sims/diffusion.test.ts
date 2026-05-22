import { describe, expect, it } from 'vitest';
import { PROMPTS, alphaBar, blur, correlation, drawPrompt, gaussianNoise, guessBlur, meanSquared, runDiffusion, toPixels } from './diffusion';

const W = 80;
const H = 52;
const T = 10;

describe('denoise stepper (Lab 9)', () => {
  it('starts from pure noise and ends on the clear picture', () => {
    const frames = runDiffusion('boat', 3, T, W, H);
    expect(frames).toHaveLength(T + 1);
    expect(Array.from(frames[0].image)).toEqual(Array.from(gaussianNoise(3, W, H)));
    expect(meanSquared(frames[T].image, drawPrompt('boat', 3, W, H))).toBeLessThan(1e-10);
    expect(frames[0].noiseLevel).toBeCloseTo(1);
    expect(frames[T].noiseLevel).toBe(0);
  });

  it('gets closer to the picture, and less noisy, with every step', () => {
    for (const { id } of PROMPTS) {
      const frames = runDiffusion(id, 5, T, W, H);
      const target = drawPrompt(id, 5, W, H);
      for (let k = 1; k <= T; k++) {
        expect(meanSquared(frames[k].image, target), `${id} step ${k}`).toBeLessThan(meanSquared(frames[k - 1].image, target));
        expect(frames[k].noiseLevel).toBeLessThan(frames[k - 1].noiseLevel);
      }
    }
  });

  it('predicts the noise: at the first step its guess matches the real starting noise', () => {
    const frames = runDiffusion('city', 2, T, W, H);
    expect(correlation(frames[0].noise, gaussianNoise(2, W, H))).toBeGreaterThan(0.99);
  });

  it('steers the same starting noise to different pictures with different prompts', () => {
    const a = runDiffusion('mountains', 7, T, W, H);
    const b = runDiffusion('balloon', 7, T, W, H);
    expect(Array.from(a[0].image)).toEqual(Array.from(b[0].image));
    expect(meanSquared(a[T].image, b[T].image)).toBeGreaterThan(0.05);
  });

  it('is the same every time for the same prompt and seed, and different for a new seed', () => {
    const a = runDiffusion('balloon', 4, T, W, H);
    const b = runDiffusion('balloon', 4, T, W, H);
    expect(Array.from(a[T].image)).toEqual(Array.from(b[T].image));
    const c = runDiffusion('balloon', 9, T, W, H);
    expect(meanSquared(a[T].image, c[T].image)).toBeGreaterThan(0.005);
  });

  it('guesses blurry shapes first and sharp ones at the end', () => {
    const sizes = Array.from({ length: T }, (_, i) => guessBlur(T - i, T));
    expect(sizes[0]).toBeGreaterThan(10);
    expect(sizes[T - 1]).toBe(0);
    for (let i = 1; i < T; i++) expect(sizes[i]).toBeLessThanOrEqual(sizes[i - 1]);
  });

  it('uses a schedule from all picture (t = 0) to all noise (t = T)', () => {
    expect(alphaBar(0, T)).toBe(1);
    expect(alphaBar(T, T)).toBeLessThan(1e-6);
    for (let t = 1; t <= T; t++) expect(alphaBar(t, T)).toBeLessThan(alphaBar(t - 1, T));
  });

  it('blurs without changing the average colour', () => {
    const img = drawPrompt('city', 1, W, H);
    const avg = (a: Float32Array) => a.reduce((s, v) => s + v, 0) / a.length;
    expect(avg(blur(img, W, H, 4))).toBeCloseTo(avg(img), 1);
    expect(meanSquared(blur(img, W, H, 0), img)).toBe(0);
  });

  it('turns images into canvas pixels', () => {
    const px = toPixels(new Float32Array([-1, 0, 1]));
    expect(Array.from(px)).toEqual([0, 128, 255, 255]);
    expect(toPixels(new Float32Array([0, 0, 0]), 'noise')[0]).toBe(128);
  });
});
