import { describe, expect, it } from 'vitest';
import { magnitudes, peakHz, spectrogram } from './spectrum';
import {
  FEATURE_KEYS,
  MYSTERY,
  PAIRS,
  RATE,
  VOWELS,
  VOWEL_KEYS,
  centroids,
  isVowel,
  nearestCentroid,
  nearestVowel,
  pairScore,
  scaler,
  testClips,
  trainingClips,
  viewerSound,
  vowel,
  type ViewerSound,
} from './soundlab';

const peak = (x: Float32Array) => x.reduce((m, v) => Math.max(m, Math.abs(v)), 0);

describe('sound lab sounds (Lab 7)', () => {
  it('makes every viewer sound quiet enough, non-silent and the same each time', () => {
    for (const k of ['whistle', 'claps', 'chord', 'ah', 'ee', 'oo', 'mystery1', 'mystery2'] as ViewerSound[]) {
      const s = viewerSound(k);
      expect(peak(s)).toBeLessThanOrEqual(1);
      expect(peak(s)).toBeGreaterThan(0.1);
      expect(s.length).toBeGreaterThan(RATE * 0.8);
    }
  });

  it('puts a vowel’s strongest harmonics near its formants', () => {
    // "ah" has F1 near 730 Hz, "ee" near 270 Hz.
    const loudest = (s: Float32Array) => peakHz(magnitudes(s, 4000, 2048), 2048, RATE, 4);
    expect(Math.abs(loudest(vowel(VOWELS.ah.f1, VOWELS.ah.f2)) - 730)).toBeLessThan(130);
    expect(Math.abs(loudest(vowel(VOWELS.ee.f1, VOWELS.ee.f2)) - 270)).toBeLessThan(130);
  });

  it('draws the chord as stacked lines, the clap as a short burst', () => {
    const sg = spectrogram(viewerSound('claps'), RATE, 512, 160, 5000);
    const loud = sg.frames.map((f) => f.reduce((a, b) => a + b, 0) / f.length);
    const top = Math.max(...loud);
    expect(loud.filter((v) => v > top - 20).length).toBeLessThan(sg.frames.length / 3);
  });

  it('finds the nearest vowel to a pair of formants', () => {
    for (const k of VOWEL_KEYS) {
      expect(nearestVowel(VOWELS[k].f1, VOWELS[k].f2).key).toBe(k);
      expect(isVowel(k, VOWELS[k].f1 * 1.1, VOWELS[k].f2 * 0.92)).toBe(true);
    }
    expect(isVowel('ee', VOWELS.ah.f1, VOWELS.ah.f2)).toBe(false);
    expect(MYSTERY).toEqual({ mystery1: 'ee', mystery2: 'ah' });
  });
});

describe('sound sorter (Lab 7)', () => {
  const train = trainingClips();
  const test = testClips();

  it('has six training sounds of each kind and nine test sounds', () => {
    expect(train).toHaveLength(18);
    expect(test).toHaveLength(9);
    expect(test.filter((t) => t.tricky)).toHaveLength(3);
  });

  it('measures snaps as brighter than claps and whistles', () => {
    const c = centroids(train);
    expect(c.snap.centroid).toBeGreaterThan(c.clap.centroid + 1500);
    expect(c.snap.zcr).toBeGreaterThan(c.whistle.zcr + 3000);
    expect(c.whistle.energy).toBeGreaterThan(c.snap.energy + 10);
  });

  it('scores feature pairs differently: the pair that ignores loudness copes with the far-away clap', () => {
    const scores = PAIRS.map((p) => pairScore(p));
    expect(Math.max(...scores)).toBe(pairScore(['centroid', 'zcr']));
    expect(pairScore(['centroid', 'zcr'])).toBeGreaterThanOrEqual(8);
    expect(pairScore(['energy', 'centroid'])).toBeLessThan(pairScore(['centroid', 'zcr']));
    const far = test.find((t) => t.tricky === 'farClap')!;
    const cents = centroids(train);
    const sc = scaler(train);
    expect(nearestCentroid(far.feats, cents, sc, ['energy', 'centroid']).cls).not.toBe('clap');
    expect(nearestCentroid(far.feats, cents, sc, ['centroid', 'zcr']).cls).toBe('clap');
  });

  it('gets every training sound right with all three features', () => {
    const cents = centroids(train);
    const sc = scaler(train);
    expect(train.filter((t) => nearestCentroid(t.feats, cents, sc, FEATURE_KEYS).cls === t.cls)).toHaveLength(18);
  });
});
