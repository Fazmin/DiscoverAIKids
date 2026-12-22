// World 4 "How AI Hears": sounds made from maths, with no recordings and no microphone.
// `wavePicture` is a slowed-down drawing of each sound, so a child can see its shape
// (claps are short and spiky, whistles are smooth wiggles). `synth` makes the samples
// the app plays through Web Audio.

import { clamp, rng } from './random';

export type SoundKind = 'clap' | 'whistle' | 'drum' | 'hum';
export const SOUND_KINDS: SoundKind[] = ['clap', 'whistle', 'drum', 'hum'];

const SEEDS: Record<SoundKind, number> = { clap: 11, whistle: 23, drum: 37, hum: 53 };

/** How long each sound plays, in seconds. */
export const DURATION: Record<SoundKind, number> = { clap: 0.3, whistle: 0.8, drum: 0.6, hum: 0.8 };

/** A smooth hump from 0 up to 1 and back to 0 between `a` and `b`. */
function hump(x: number, a: number, b: number, power = 0.8) {
  if (x <= a || x >= b) return 0;
  return Math.sin((Math.PI * (x - a)) / (b - a)) ** power;
}

/**
 * A drawing of the sound: `n` points between -1 and 1, left to right.
 * The wiggles are far slower than the real sound so they can be seen.
 */
export function wavePicture(kind: SoundKind, n = 240, seed = 1): number[] {
  const rand = rng(seed * 101 + SEEDS[kind]);
  const pts: number[] = [];
  for (let i = 0; i < n; i++) {
    const x = i / (n - 1);
    const jitter = rand() * 2 - 1; // drawn for every point, so the pattern is stable
    let y = 0;
    switch (kind) {
      case 'clap': {
        // One sudden burst of jagged noise that dies away fast.
        const t = x - 0.12;
        y = t < 0 ? 0.03 * jitter : jitter * Math.exp(-t * 16);
        break;
      }
      case 'whistle': {
        // Even, smooth wiggles that fade in and out.
        y = 0.78 * hump(x, 0, 1, 0.5) * Math.sin(2 * Math.PI * 12 * x);
        break;
      }
      case 'drum': {
        // A big, slow boom that gets lower and fades away.
        const t = x - 0.05;
        y = t < 0 ? 0 : 0.95 * Math.exp(-t * 3) * Math.sin(2 * Math.PI * (6 * t - 1.5 * t * t));
        break;
      }
      case 'hum': {
        // A voice-like "hel-lo": bumpy wiggles in two parts.
        const phase = 2 * Math.PI * (x < 0.45 ? 11 * x : 11 * x + 1.5 * (x - 0.45) ** 2);
        const voice = (Math.sin(phase) + 0.45 * Math.sin(2 * phase + 0.6) + 0.25 * Math.sin(3 * phase + 1.1)) / 1.45;
        const env = Math.max(hump(x, 0.04, 0.42), 0.85 * hump(x, 0.48, 0.96));
        y = 0.9 * env * voice;
        break;
      }
    }
    pts.push(clamp(y, -1, 1));
  }
  return pts;
}

/** How jagged a drawing is: the average sharp turn between neighbouring points. */
export function roughness(points: number[]): number {
  const peak = Math.max(...points.map(Math.abs)) || 1;
  let sum = 0;
  for (let i = 1; i < points.length - 1; i++) sum += Math.abs(points[i + 1] - 2 * points[i] + points[i - 1]);
  return sum / (points.length - 2) / peak;
}

/** How much of the sound is in one short moment: the peak over the average loudness. */
export function spikiness(points: number[]): number {
  const peak = Math.max(...points.map(Math.abs));
  const rms = Math.sqrt(points.reduce((s, v) => s + v * v, 0) / points.length) || 1;
  return peak / rms;
}

/** An SVG path for a drawing, fitted to a `width` × `height` box. */
export function wavePath(points: number[], width: number, height: number): string {
  const mid = height / 2;
  const amp = height * 0.45;
  return points
    .map((y, i) => `${i === 0 ? 'M' : 'L'}${((i / (points.length - 1)) * width).toFixed(1)} ${(mid - y * amp).toFixed(1)}`)
    .join(' ');
}

/** The real sound as samples between -1 and 1, ready for an AudioBuffer. */
export function synth(kind: SoundKind, sampleRate = 22050, seed = 1): Float32Array {
  const rand = rng(seed * 977 + SEEDS[kind]);
  const len = Math.round(DURATION[kind] * sampleRate);
  const out = new Float32Array(len);
  const dt = 1 / sampleRate;
  let phase = 0;
  let prevNoise = 0;
  for (let i = 0; i < len; i++) {
    const t = i * dt;
    const noise = rand() * 2 - 1;
    let s = 0;
    switch (kind) {
      case 'clap': {
        // A few tiny bursts close together, then a quick fade: that is what hands sound like.
        const burst = t < 0.012 ? 0.5 + 0.5 * Math.cos(2 * Math.PI * 330 * t) : 1;
        const env = Math.min(1, t / 0.002) * Math.exp(-t / 0.035);
        s = 0.85 * burst * env * (noise - 0.6 * prevNoise);
        break;
      }
      case 'whistle': {
        const f = 1350 + 300 * (1 - Math.exp(-t / 0.08)) + 25 * Math.sin(2 * Math.PI * 5 * t);
        phase += 2 * Math.PI * f * dt;
        const env = Math.min(1, t / 0.05) * Math.min(1, (DURATION.whistle - t) / 0.15);
        s = 0.5 * env * Math.sin(phase);
        break;
      }
      case 'drum': {
        const f = 55 + 90 * Math.exp(-t / 0.05);
        phase += 2 * Math.PI * f * dt;
        s = 0.9 * Math.exp(-t / 0.18) * Math.sin(phase) + 0.25 * Math.exp(-t / 0.006) * noise;
        break;
      }
      case 'hum': {
        const f = t < 0.35 ? 190 : 220 - 50 * Math.min(1, (t - 0.38) / 0.4);
        phase += 2 * Math.PI * f * dt;
        const voice = [1, 0.5, 0.3, 0.2, 0.1].reduce((acc, w, h) => acc + w * Math.sin((h + 1) * phase), 0) / 2.1;
        const env = Math.max(hump(t, 0.02, 0.33, 0.6), 0.85 * hump(t, 0.38, 0.79, 0.6));
        s = 0.8 * env * voice;
        break;
      }
    }
    prevNoise = noise;
    out[i] = clamp(s, -1, 1);
  }
  return out;
}
