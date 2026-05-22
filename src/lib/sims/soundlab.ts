// Lab 7 "Speech & Sound": every sound made from maths (no recordings, no microphone).
//
// - Viewer sounds for the spectrogram: a rising whistle, two claps, a chord and three
//   voice-like vowels. The vowels are a buzzing "voice" (a fundamental plus its
//   harmonics) shaped by formants, the resonances of the throat and mouth that make
//   "ah" sound different from "ee". Formant values are typical adult averages from
//   classic measurements of American English vowels (about 730/1090 Hz for "ah",
//   270/2290 Hz for "ee", 300/870 Hz for "oo").
// - Sorter sounds: claps, finger snaps and whistles with seeded variety, plus the three
//   features the Sound Sorter uses (energy, spectral centroid, zero-crossing rate) and
//   a nearest-centroid classifier.

import { energyDb, spectralCentroid, zeroCrossingRate } from './spectrum';
import { clamp, rng } from './random';

export const RATE = 16000;

// ---------------------------------------------------------------- vowels

export type VowelKey = 'ah' | 'ee' | 'oo';
export const VOWELS: Record<VowelKey, { name: string; example: string; f1: number; f2: number; f3: number }> = {
  ah: { name: '“ah”', example: 'as in “father”', f1: 730, f2: 1090, f3: 2440 },
  ee: { name: '“ee”', example: 'as in “see”', f1: 270, f2: 2290, f3: 3010 },
  oo: { name: '“oo”', example: 'as in “boot”', f1: 300, f2: 870, f3: 2240 },
};
export const VOWEL_KEYS = Object.keys(VOWELS) as VowelKey[];

/** How strongly the throat and mouth pass each frequency: a bump at each formant. */
export function formantGain(f: number, f1: number, f2: number, f3 = 2600): number {
  const bump = (F: number, B: number) => 1 / (1 + ((f - F) / (B / 2)) ** 2);
  return 0.02 + bump(f1, 110) + 0.75 * bump(f2, 140) + 0.2 * bump(f3, 200);
}

/** A voice-like vowel: harmonics of `f0` (the pitch) shaped by formants F1 and F2. */
export function vowel(f1: number, f2: number, f0 = 120, seconds = 0.9, f3 = 2600, rate = RATE): Float32Array {
  const n = Math.round(seconds * rate);
  const out = new Float32Array(n);
  const H = Math.floor(5000 / f0);
  const amps: number[] = [];
  for (let h = 1; h <= H; h++) amps.push(formantGain(h * f0, f1, f2, f3) / Math.sqrt(h));
  const norm = 0.5 / amps.reduce((a, b) => a + b, 0) ** 0.75;
  let phase = 0;
  for (let i = 0; i < n; i++) {
    const t = i / rate;
    // A slight wobble and fall in pitch, like a real voice.
    const f = f0 * (1 + 0.012 * Math.sin(2 * Math.PI * 5 * t) - 0.04 * (t / seconds));
    phase += (2 * Math.PI * f) / rate;
    let s = 0;
    for (let h = 1; h <= H; h++) s += amps[h - 1] * Math.sin(h * phase);
    const env = Math.min(1, t / 0.04) * Math.min(1, (seconds - t) / 0.08);
    out[i] = clamp(norm * env * s, -1, 1);
  }
  return out;
}

// ---------------------------------------------------------------- viewer sounds

export type ViewerSound = 'whistle' | 'claps' | 'chord' | 'ah' | 'ee' | 'oo' | 'mystery1' | 'mystery2';
export const VIEWER_INFO: Record<ViewerSound, { name: string; emoji: string; about: string }> = {
  whistle: { name: 'Rising whistle', emoji: '😗', about: 'One frequency sliding up from 800 to 2,400 Hz: a single line that climbs.' },
  claps: { name: 'Two claps', emoji: '👏', about: 'Short bursts that contain almost every frequency at once: tall, thin stripes.' },
  chord: { name: 'Chord', emoji: '🎹', about: 'Three notes (262, 330 and 392 Hz) plus their harmonics: stacked lines.' },
  ah: { name: 'Vowel “ah”', emoji: '🗣️', about: 'A voice at 120 Hz: evenly spaced harmonics, bright where the formants are.' },
  ee: { name: 'Vowel “ee”', emoji: '🗣️', about: 'Same voice, different mouth shape: formants near 270 and 2,290 Hz.' },
  oo: { name: 'Vowel “oo”', emoji: '🗣️', about: 'Both formants low, near 300 and 870 Hz.' },
  mystery1: { name: 'Mystery vowel A', emoji: '❓', about: 'A higher voice (220 Hz). Which vowel is it?' },
  mystery2: { name: 'Mystery vowel B', emoji: '❓', about: 'A lower voice (95 Hz). Which vowel is it?' },
};
/** The answers to the mystery vowels. */
export const MYSTERY: Record<'mystery1' | 'mystery2', VowelKey> = { mystery1: 'ee', mystery2: 'ah' };

function whistleSweep(rate: number): Float32Array {
  const T = 1.1;
  const n = Math.round(T * rate);
  const out = new Float32Array(n);
  let phase = 0;
  for (let i = 0; i < n; i++) {
    const t = i / rate;
    const f = 800 * 3 ** (t / T) * (1 + 0.006 * Math.sin(2 * Math.PI * 6 * t));
    phase += (2 * Math.PI * f) / rate;
    out[i] = 0.45 * Math.min(1, t / 0.05) * Math.min(1, (T - t) / 0.08) * Math.sin(phase);
  }
  return out;
}

function claps(rate: number): Float32Array {
  const T = 1.0;
  const out = new Float32Array(Math.round(T * rate));
  const r = rng(71);
  for (const at of [0.15, 0.6]) {
    const start = Math.round(at * rate);
    let lp = 0;
    for (let i = 0; i < 0.25 * rate && start + i < out.length; i++) {
      const t = i / rate;
      const noise = r() * 2 - 1;
      lp += 0.55 * (noise - lp);
      out[start + i] += 0.9 * Math.min(1, t / 0.001) * Math.exp(-t / 0.03) * (noise - 0.5 * lp);
    }
  }
  for (let i = 0; i < out.length; i++) out[i] = clamp(out[i], -1, 1);
  return out;
}

function chord(rate: number): Float32Array {
  const T = 1.3;
  const n = Math.round(T * rate);
  const out = new Float32Array(n);
  const notes = [261.63, 329.63, 392.0];
  for (let i = 0; i < n; i++) {
    const t = i / rate;
    let s = 0;
    for (const f of notes) for (let h = 1; h <= 4; h++) s += (0.5 / h) * Math.sin(2 * Math.PI * f * h * t);
    out[i] = 0.16 * Math.min(1, t / 0.01) * Math.exp(-t / 0.9) * s;
  }
  return out;
}

const viewerCache = new Map<ViewerSound, Float32Array>();
export function viewerSound(k: ViewerSound): Float32Array {
  let s = viewerCache.get(k);
  if (s) return s;
  switch (k) {
    case 'whistle':
      s = whistleSweep(RATE);
      break;
    case 'claps':
      s = claps(RATE);
      break;
    case 'chord':
      s = chord(RATE);
      break;
    case 'mystery1':
      s = vowel(VOWELS.ee.f1 * 1.12, VOWELS.ee.f2 * 1.12, 220, 0.9, VOWELS.ee.f3 * 1.1);
      break;
    case 'mystery2':
      s = vowel(VOWELS.ah.f1 * 0.95, VOWELS.ah.f2 * 0.95, 95, 0.9, VOWELS.ah.f3);
      break;
    default: {
      const v = VOWELS[k];
      s = vowel(v.f1, v.f2, 120, 0.9, v.f3);
    }
  }
  viewerCache.set(k, s);
  return s;
}

/**
 * Which vowel a pair of formants is closest to, measured on a log scale (so 100 Hz
 * matters more down low than up high, as it does to our ears).
 */
export function nearestVowel(f1: number, f2: number): { key: VowelKey; distance: number } {
  let best: VowelKey = 'ah';
  let bestD = Infinity;
  for (const k of VOWEL_KEYS) {
    const d = Math.hypot(Math.log2(f1 / VOWELS[k].f1), Math.log2(f2 / VOWELS[k].f2));
    if (d < bestD) {
      bestD = d;
      best = k;
    }
  }
  return { key: best, distance: bestD };
}

/** Close enough to count as the target vowel: within about a third of an octave on both formants. */
export const isVowel = (k: VowelKey, f1: number, f2: number) => Math.hypot(Math.log2(f1 / VOWELS[k].f1), Math.log2(f2 / VOWELS[k].f2)) <= 0.35;

// ---------------------------------------------------------------- sorter sounds

export type SoundClass = 'clap' | 'snap' | 'whistle';
export const SOUND_CLASSES: SoundClass[] = ['clap', 'snap', 'whistle'];
export const SOUND_INFO: Record<SoundClass, { name: string; emoji: string }> = {
  clap: { name: 'Clap', emoji: '👏' },
  snap: { name: 'Snap', emoji: '🫰' },
  whistle: { name: 'Whistle', emoji: '😗' },
};

export type Tricky = 'farClap' | 'lowWhistle' | 'loudSnap' | null;
export type Clip = { id: string; cls: SoundClass; tricky: Tricky; label: string; samples: Float32Array; feats: Feats };
export type FeatureKey = 'energy' | 'centroid' | 'zcr';
export type Feats = Record<FeatureKey, number>;
export const FEATURES: Record<FeatureKey, { name: string; unit: string; about: string; lo: number; hi: number }> = {
  energy: { name: 'Energy', unit: 'dB', about: 'How loud the clip is overall (root-mean-square level).', lo: -48, hi: -6 },
  centroid: { name: 'Spectral centroid', unit: 'Hz', about: 'The “centre of mass” of the spectrum: how bright it sounds.', lo: 1000, hi: 6000 },
  zcr: { name: 'Zero-crossing rate', unit: '/s', about: 'How many times a second the wave crosses zero.', lo: 0, hi: 10500 },
};
export const FEATURE_KEYS = Object.keys(FEATURES) as FeatureKey[];
export const CLIP_SECONDS = 0.5;
let HISS = 0.06;
/** For tuning tests only. */
export const setHiss = (h: number) => (HISS = h);

/** One sound. `gain` is how close the microphone was (1 = normal). */
export function makeClip(cls: SoundClass, seed: number, opts: { gain?: number; pitch?: number } = {}, rate = RATE): Float32Array {
  const r = rng(seed);
  const n = Math.round(CLIP_SECONDS * rate);
  const out = new Float32Array(n);
  const start = Math.round((0.03 + r() * 0.04) * rate);
  const gain = (opts.gain ?? 1) * (0.7 + r() * 0.5);
  switch (cls) {
    case 'clap': {
      // Hands meeting: a burst of rough noise, centred around 1–3 kHz, that dies away in
      // about 30 ms. The hiss on top makes the wave cross zero far more often than a
      // whistle of the same brightness.
      const tau = 0.025 + r() * 0.02;
      const cut = 0.3 + r() * 0.1;
      const hiss = HISS * (0.8 + r() * 0.4);
      let a = 0;
      let b = 0;
      let slow = 0;
      for (let i = 0; start + i < n; i++) {
        const t = i / rate;
        const noise = r() * 2 - 1;
        a += cut * (noise - a);
        b += cut * (a - b);
        slow += 0.06 * (b - slow);
        const env = Math.min(1, t / 0.0015) * Math.exp(-t / tau) * (t < 0.008 ? 0.6 + 0.4 * Math.cos(2 * Math.PI * 250 * t) : 1);
        out[start + i] = 2.4 * gain * env * (b - slow + hiss * (r() * 2 - 1));
      }
      break;
    }
    case 'snap': {
      // Fingers snapping: a very short, bright click (most energy above 3 kHz).
      const tau = 0.005 + r() * 0.005;
      let prev = 0;
      for (let i = 0; start + i < n; i++) {
        const t = i / rate;
        const noise = r() * 2 - 1;
        const hp = noise - 0.9 * prev;
        prev = noise;
        out[start + i] = 0.33 * gain * Math.min(1, t / 0.0004) * Math.exp(-t / tau) * hp;
      }
      break;
    }
    case 'whistle': {
      // A steady tone between about 1.2 and 2.2 kHz, with a little breath noise.
      const f0 = opts.pitch ?? 1200 + r() * 1000;
      const len = 0.3 + r() * 0.1;
      let phase = 0;
      for (let i = 0; start + i < n; i++) {
        const t = i / rate;
        if (t > len) break;
        const f = f0 * (1 + 0.01 * Math.sin(2 * Math.PI * 5.5 * t));
        phase += (2 * Math.PI * f) / rate;
        const env = Math.min(1, t / 0.03) * Math.min(1, (len - t) / 0.04);
        out[start + i] = gain * 0.3 * env * (Math.sin(phase) + 0.04 * (r() * 2 - 1));
      }
      break;
    }
  }
  for (let i = 0; i < n; i++) out[i] = clamp(out[i], -1, 1);
  return out;
}

export function measure(samples: Float32Array, rate = RATE): Feats {
  return { energy: energyDb(samples), centroid: spectralCentroid(samples, rate), zcr: zeroCrossingRate(samples, rate) };
}

function clip(cls: SoundClass, seed: number, id: string, label: string, tricky: Tricky = null, opts: { gain?: number; pitch?: number } = {}): Clip {
  const samples = makeClip(cls, seed, opts);
  return { id, cls, tricky, label, samples, feats: measure(samples) };
}

let trainCache: Clip[] | null = null;
let testCache: Clip[] | null = null;

/** Six recordings of each sound, made at a normal distance. */
export function trainingClips(): Clip[] {
  return (trainCache ??= SOUND_CLASSES.flatMap((c, ci) =>
    Array.from({ length: 6 }, (_, i) => clip(c, 1000 + ci * 100 + i * 11, `${c}-${i}`, `${SOUND_INFO[c].name} ${i + 1}`)),
  ));
}

/** Nine new sounds: two ordinary ones of each kind, plus one tricky one of each. */
export function testClips(): Clip[] {
  return (testCache ??= [
    clip('clap', 5001, 't-clap-1', 'Clap'),
    clip('snap', 5002, 't-snap-1', 'Snap'),
    clip('whistle', 5003, 't-whistle-1', 'Whistle'),
    clip('clap', 5004, 't-clap-2', 'Clap'),
    clip('snap', 5005, 't-snap-2', 'Snap'),
    clip('whistle', 5006, 't-whistle-2', 'Whistle'),
    clip('clap', 5007, 't-clap-far', 'Far-away clap', 'farClap', { gain: 0.14 }),
    clip('whistle', 5008, 't-whistle-low', 'Low whistle', 'lowWhistle', { pitch: 700 }),
    clip('snap', 5009, 't-snap-loud', 'Snap close to the microphone', 'loudSnap', { gain: 2.6 }),
  ]);
}

// ---------------------------------------------------------------- nearest centroid

export type Scaler = Record<FeatureKey, { mean: number; sd: number }>;

/** Rescales each feature to "standard units" (mean 0, spread 1) so hertz don't drown out decibels. */
export function scaler(clips: Clip[]): Scaler {
  const out = {} as Scaler;
  for (const k of FEATURE_KEYS) {
    const vs = clips.map((c) => c.feats[k]);
    const mean = vs.reduce((a, b) => a + b, 0) / vs.length;
    const sd = Math.sqrt(vs.reduce((a, b) => a + (b - mean) ** 2, 0) / vs.length) || 1;
    out[k] = { mean, sd };
  }
  return out;
}

export type Centroids = Record<SoundClass, Feats>;

/** The average of each class's training features. */
export function centroids(clips: Clip[]): Centroids {
  const out = {} as Centroids;
  for (const c of SOUND_CLASSES) {
    const mine = clips.filter((x) => x.cls === c);
    out[c] = { energy: 0, centroid: 0, zcr: 0 };
    for (const k of FEATURE_KEYS) out[c][k] = mine.reduce((a, b) => a + b.feats[k], 0) / Math.max(1, mine.length);
  }
  return out;
}

/** Predicts the class whose centroid is nearest, using only the chosen features. */
export function nearestCentroid(f: Feats, cents: Centroids, sc: Scaler, use: FeatureKey[]): { cls: SoundClass; dist: Record<SoundClass, number> } {
  const dist = {} as Record<SoundClass, number>;
  let best: SoundClass = 'clap';
  for (const c of SOUND_CLASSES) {
    dist[c] = Math.sqrt(use.reduce((a, k) => a + ((f[k] - cents[c][k]) / sc[k].sd) ** 2, 0));
    if (dist[c] < dist[best]) best = c;
  }
  return { cls: best, dist };
}

export type Pair = [FeatureKey, FeatureKey];
export const PAIRS: Pair[] = [
  ['centroid', 'zcr'],
  ['energy', 'centroid'],
  ['energy', 'zcr'],
];
export const pairKey = (p: Pair) => [...p].sort().join('+');

/** How many of the test sounds a feature pair gets right. */
export function pairScore(use: FeatureKey[], train = trainingClips(), test = testClips()): number {
  const cents = centroids(train);
  const sc = scaler(train);
  return test.filter((t) => nearestCentroid(t.feats, cents, sc, use).cls === t.cls).length;
}

/** Points on the plot can come from the edge of the axis range. */
export const onAxis = (k: FeatureKey, v: number) => clamp((v - FEATURES[k].lo) / (FEATURES[k].hi - FEATURES[k].lo), 0, 1);
