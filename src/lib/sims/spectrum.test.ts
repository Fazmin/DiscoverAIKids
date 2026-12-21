import { describe, expect, it } from 'vitest';
import { binHz, energyDb, fft, magnitudes, peakHz, spectralCentroid, spectrogram, zeroCrossingRate } from './spectrum';

const sine = (f: number, rate: number, n: number, amp = 1) => Float64Array.from({ length: n }, (_, i) => amp * Math.sin((2 * Math.PI * f * i) / rate));

describe('FFT (Lab 7)', () => {
  it('matches a slow, direct Fourier transform', () => {
    const n = 64;
    let seed = 7;
    const x = Float64Array.from({ length: n }, () => ((seed = (seed * 16807) % 2147483647) / 2147483647) * 2 - 1);
    const re = Float64Array.from(x);
    const im = new Float64Array(n);
    fft(re, im);
    for (const k of [0, 1, 5, 17, 32, 63]) {
      let r = 0;
      let i = 0;
      for (let t = 0; t < n; t++) {
        r += x[t] * Math.cos((2 * Math.PI * k * t) / n);
        i -= x[t] * Math.sin((2 * Math.PI * k * t) / n);
      }
      expect(re[k]).toBeCloseTo(r, 8);
      expect(im[k]).toBeCloseTo(i, 8);
    }
  });

  it('keeps the energy the same (Parseval)', () => {
    const x = sine(440, 8000, 256);
    const re = Float64Array.from(x);
    const im = new Float64Array(256);
    fft(re, im);
    const time = x.reduce((a, v) => a + v * v, 0);
    const freq = re.reduce((a, v, i) => a + v * v + im[i] * im[i], 0) / 256;
    expect(freq).toBeCloseTo(time, 6);
  });

  it('refuses lengths that are not powers of two', () => {
    expect(() => fft(new Float64Array(6), new Float64Array(6))).toThrow();
  });

  it('finds the frequency of a pure tone', () => {
    const rate = 16000;
    const m = magnitudes(sine(1000, rate, 1024), 0, 1024);
    expect(peakHz(m, 1024, rate)).toBeCloseTo(1000, -2);
    expect(binHz(32, 512, 16000)).toBe(1000);
  });

  it('gives a full-scale sine a magnitude near 1', () => {
    const rate = 16000;
    // 1000 Hz sits exactly on bin 32 of a 512-point FFT.
    const m = magnitudes(sine(1000, rate, 512), 0, 512);
    expect(m[32]).toBeGreaterThan(0.9);
    expect(m[32]).toBeLessThan(1.1);
  });

  it('draws a rising tone as a rising line', () => {
    const rate = 16000;
    const n = rate;
    let phase = 0;
    const x = new Float32Array(n);
    for (let i = 0; i < n; i++) {
      phase += (2 * Math.PI * (500 + (2500 * i) / n)) / rate;
      x[i] = Math.sin(phase);
    }
    const sg = spectrogram(x, rate, 512, 160, 5000);
    const peak = (f: Float32Array) => f.indexOf(Math.max(...f));
    const early = peak(sg.frames[10]);
    const late = peak(sg.frames[sg.frames.length - 10]);
    expect(late).toBeGreaterThan(early * 2);
    expect(sg.bins).toBe(161);
  });

  it('measures features: loudness, brightness and zero crossings', () => {
    const rate = 16000;
    const quiet = Float32Array.from(sine(1000, rate, 8000, 0.1));
    const loud = Float32Array.from(sine(1000, rate, 8000, 0.8));
    expect(energyDb(loud) - energyDb(quiet)).toBeCloseTo(20 * Math.log10(8), 1);
    expect(zeroCrossingRate(loud, rate)).toBeCloseTo(2000, -2);
    expect(spectralCentroid(Float32Array.from(sine(3000, rate, 8000)), rate)).toBeGreaterThan(spectralCentroid(loud, rate) * 2);
    // Silence around a sound does not change its brightness or crossing rate.
    const padded = new Float32Array(16000);
    padded.set(loud, 4000);
    expect(zeroCrossingRate(padded, rate)).toBeCloseTo(zeroCrossingRate(loud, rate), -2);
  });
});
