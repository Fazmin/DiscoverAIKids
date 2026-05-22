// Lab 7 "Speech & Sound": a small fast Fourier transform (FFT) and the sound features
// built on it. An FFT turns a short slice of a waveform (amplitude over time) into a
// spectrum (how much of each frequency it contains). A spectrogram is many spectra
// side by side: time left to right, frequency bottom to top, loudness as brightness.

/** In-place radix-2 FFT. `re` and `im` must have the same power-of-two length. */
export function fft(re: Float64Array, im: Float64Array): void {
  const n = re.length;
  if (n !== im.length || n === 0 || (n & (n - 1)) !== 0) throw new Error('FFT length must be a power of two');
  // Bit-reversal permutation.
  for (let i = 1, j = 0; i < n; i++) {
    let bit = n >> 1;
    for (; j & bit; bit >>= 1) j ^= bit;
    j ^= bit;
    if (i < j) {
      [re[i], re[j]] = [re[j], re[i]];
      [im[i], im[j]] = [im[j], im[i]];
    }
  }
  // Butterflies.
  for (let len = 2; len <= n; len <<= 1) {
    const ang = (-2 * Math.PI) / len;
    const wr = Math.cos(ang);
    const wi = Math.sin(ang);
    for (let i = 0; i < n; i += len) {
      let cr = 1;
      let ci = 0;
      for (let k = 0; k < len / 2; k++) {
        const a = i + k;
        const b = a + len / 2;
        const xr = re[b] * cr - im[b] * ci;
        const xi = re[b] * ci + im[b] * cr;
        re[b] = re[a] - xr;
        im[b] = im[a] - xi;
        re[a] += xr;
        im[a] += xi;
        const t = cr * wr - ci * wi;
        ci = cr * wi + ci * wr;
        cr = t;
      }
    }
  }
}

/** A Hann window: fades each slice in and out so its edges don't add false frequencies. */
const hannCache = new Map<number, Float64Array>();
export function hann(n: number): Float64Array {
  let w = hannCache.get(n);
  if (!w) {
    w = new Float64Array(n);
    for (let i = 0; i < n; i++) w[i] = 0.5 - 0.5 * Math.cos((2 * Math.PI * i) / (n - 1));
    hannCache.set(n, w);
  }
  return w;
}

/**
 * The spectrum of `size` samples starting at `start`: one magnitude per frequency bin,
 * bins 0 … size/2. Bin i is the frequency i × sampleRate / size.
 */
export function magnitudes(samples: ArrayLike<number>, start: number, size: number): Float64Array {
  const re = new Float64Array(size);
  const im = new Float64Array(size);
  const w = hann(size);
  for (let i = 0; i < size; i++) {
    const s = start + i;
    re[i] = s >= 0 && s < samples.length ? samples[s] * w[i] : 0;
  }
  fft(re, im);
  const out = new Float64Array(size / 2 + 1);
  for (let i = 0; i <= size / 2; i++) out[i] = Math.hypot(re[i], im[i]) / (size / 4);
  return out;
}

export const binHz = (bin: number, size: number, sampleRate: number) => (bin * sampleRate) / size;

/** Loudness in decibels relative to a full-scale sine wave, floored at `floor`. */
export const toDb = (mag: number, floor = -90) => Math.max(floor, 20 * Math.log10(mag + 1e-12));

export type Spectrogram = { frames: Float32Array[]; size: number; hop: number; sampleRate: number; bins: number };

/** Spectra every `hop` samples, each made from `size` samples (in decibels). */
export function spectrogram(samples: ArrayLike<number>, sampleRate: number, size = 512, hop = 160, maxHz = sampleRate / 2): Spectrogram {
  const bins = Math.min(size / 2 + 1, Math.floor((maxHz * size) / sampleRate) + 1);
  const frames: Float32Array[] = [];
  for (let start = -size / 2; start + size / 2 <= samples.length; start += hop) {
    const m = magnitudes(samples, start, size);
    const f = new Float32Array(bins);
    for (let i = 0; i < bins; i++) f[i] = toDb(m[i]);
    frames.push(f);
  }
  return { frames, size, hop, sampleRate, bins };
}

/** The loudest frequency in a spectrum, in hertz. */
export function peakHz(mags: ArrayLike<number>, size: number, sampleRate: number, fromBin = 1): number {
  let best = fromBin;
  for (let i = fromBin; i < mags.length; i++) if (mags[i] > mags[best]) best = i;
  return binHz(best, size, sampleRate);
}

// ---------------------------------------------------------------- features

/** Root-mean-square loudness of the whole clip, in decibels (0 dB is a full-scale square wave). */
export function energyDb(samples: ArrayLike<number>): number {
  let s = 0;
  for (let i = 0; i < samples.length; i++) s += samples[i] * samples[i];
  return toDb(Math.sqrt(s / Math.max(1, samples.length)));
}

/**
 * The slices of a clip that are actually sounding: start indices of `size`-sample
 * frames whose loudness is within `gateDb` of the loudest frame. Features are measured
 * on these, so silence before and after a sound doesn't change them.
 */
export function loudFrames(samples: ArrayLike<number>, size = 256, hop = 128, gateDb = 30): number[] {
  const starts: number[] = [];
  const levels: number[] = [];
  for (let start = 0; start + size <= samples.length; start += hop) {
    let s = 0;
    for (let i = 0; i < size; i++) s += samples[start + i] ** 2;
    starts.push(start);
    levels.push(toDb(Math.sqrt(s / size), -200));
  }
  const top = Math.max(...levels);
  return starts.filter((_, i) => levels[i] >= top - gateDb);
}

/** How often the wave crosses zero, per second, while it is sounding. Hissy and high sounds cross often. */
export function zeroCrossingRate(samples: ArrayLike<number>, sampleRate: number, size = 256, hop = 128): number {
  const frames = loudFrames(samples, size, hop);
  let n = 0;
  for (const start of frames) for (let i = start + 1; i < start + size; i++) if (samples[i - 1] < 0 !== samples[i] < 0) n += 1;
  return frames.length ? (n * sampleRate) / (frames.length * (size - 1)) : 0;
}

/**
 * Spectral centroid: the "centre of mass" of the spectrum, in hertz (each frequency
 * weighted by its magnitude), over the sounding part of the clip. Bright sounds have a
 * high centroid.
 */
export function spectralCentroid(samples: ArrayLike<number>, sampleRate: number, size = 256, hop = 128): number {
  let num = 0;
  let den = 0;
  for (const start of loudFrames(samples, size, hop)) {
    const m = magnitudes(samples, start, size);
    for (let i = 1; i < m.length; i++) {
      num += binHz(i, size, sampleRate) * m[i];
      den += m[i];
    }
  }
  return den > 0 ? num / den : 0;
}
