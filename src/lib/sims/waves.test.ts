import { describe, expect, it } from 'vitest';
import { DURATION, SOUND_KINDS, roughness, spikiness, synth, wavePath, wavePicture } from './waves';

describe('sound waves (World 4)', () => {
  it('draws claps spiky and whistles smooth', () => {
    const clap = wavePicture('clap');
    const whistle = wavePicture('whistle');
    expect(roughness(clap)).toBeGreaterThan(2.5 * roughness(whistle));
    expect(spikiness(clap)).toBeGreaterThan(2.5 * spikiness(whistle));
  });

  it('gives every sound a different-looking wave', () => {
    const r = SOUND_KINDS.map((k) => roughness(wavePicture(k)));
    // clap is the roughest; the smooth sounds are far smoother
    expect(Math.max(...r)).toBe(r[SOUND_KINDS.indexOf('clap')]);
    for (const k of ['whistle', 'drum', 'hum'] as const) expect(roughness(wavePicture(k))).toBeLessThan(0.2);
  });

  it('keeps drawings between -1 and 1 and the same every time', () => {
    for (const k of SOUND_KINDS) {
      const pts = wavePicture(k, 120);
      expect(pts).toHaveLength(120);
      expect(Math.max(...pts.map(Math.abs))).toBeLessThanOrEqual(1);
      expect(wavePicture(k, 120)).toEqual(pts);
    }
  });

  it('makes a path that fits its box', () => {
    const d = wavePath(wavePicture('drum', 50), 300, 100);
    const nums = d.match(/-?\d+(\.\d+)?/g)!.map(Number);
    const xs = nums.filter((_, i) => i % 2 === 0);
    const ys = nums.filter((_, i) => i % 2 === 1);
    expect(Math.min(...xs)).toBe(0);
    expect(Math.max(...xs)).toBe(300);
    expect(Math.min(...ys)).toBeGreaterThanOrEqual(0);
    expect(Math.max(...ys)).toBeLessThanOrEqual(100);
  });

  it('synthesises quiet, short, stable sounds', () => {
    for (const k of SOUND_KINDS) {
      const s = synth(k, 8000);
      expect(s.length).toBe(Math.round(DURATION[k] * 8000));
      const peak = s.reduce((m, v) => Math.max(m, Math.abs(v)), 0);
      expect(peak).toBeLessThanOrEqual(1);
      expect(peak).toBeGreaterThan(0.1);
      expect(Array.from(synth(k, 8000))).toEqual(Array.from(s));
    }
  });
});
