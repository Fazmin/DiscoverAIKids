<!--
  Spectrogram Viewer's picture (Lab 7): the waveform on top, the spectrogram below
  (time → right, frequency ↑, loudness as colour), and beside it the spectrum of one
  chosen time slice (one column of the spectrogram, which is one FFT). Click the
  spectrogram, or use the arrow buttons, to choose the slice.
-->
<script lang="ts">
  import { binHz, magnitudes, spectrogram, toDb } from '$lib/sims/spectrum';

  type Guide = { f: number; label: string };
  type Props = {
    samples: Float32Array;
    rate: number;
    size: number;
    maxHz?: number;
    guides?: Guide[];
    slice: number;
    onslice: (frame: number) => void;
  };
  let { samples, rate, size, maxHz = 5000, guides = [], slice, onslice }: Props = $props();

  const HOP = 128;
  const W = 560;
  const WAVE_H = 70;
  const SPEC_H = 230;
  const FLOOR = -80;

  const sg = $derived(spectrogram(samples, rate, size, HOP, maxHz));
  const seconds = $derived(samples.length / rate);
  const frame = $derived(Math.max(0, Math.min(sg.frames.length - 1, slice)));
  const sliceSpec = $derived.by(() => {
    const m = magnitudes(samples, frame * HOP - size / 2, size);
    return Array.from({ length: sg.bins }, (_, i) => toDb(m[i]));
  });
  const peak = $derived.by(() => {
    let best = 1;
    for (let i = 1; i < sliceSpec.length; i++) if (sliceSpec[i] > sliceSpec[best]) best = i;
    return { hz: binHz(best, size, rate), db: sliceSpec[best] };
  });

  // Dark purple → orange → pale yellow, readable in light and dark themes.
  const STOPS: [number, number, number][] = [
    [10, 8, 30],
    [70, 20, 110],
    [170, 50, 110],
    [245, 120, 60],
    [252, 235, 150],
  ];
  function colour(t: number): [number, number, number] {
    const x = Math.max(0, Math.min(0.9999, t)) * (STOPS.length - 1);
    const i = Math.floor(x);
    const f = x - i;
    return [0, 1, 2].map((c) => STOPS[i][c] + (STOPS[i + 1][c] - STOPS[i][c]) * f) as [number, number, number];
  }

  let specCanvas = $state<HTMLCanvasElement | null>(null);
  let waveCanvas = $state<HTMLCanvasElement | null>(null);

  $effect(() => {
    const ctx = specCanvas?.getContext('2d');
    if (!ctx) return;
    const w = sg.frames.length;
    const h = sg.bins;
    const img = ctx.createImageData(w, h);
    for (let x = 0; x < w; x++)
      for (let b = 0; b < h; b++) {
        const [r, g, bl] = colour((sg.frames[x][b] - FLOOR) / -FLOOR);
        const o = ((h - 1 - b) * w + x) * 4;
        img.data[o] = r;
        img.data[o + 1] = g;
        img.data[o + 2] = bl;
        img.data[o + 3] = 255;
      }
    specCanvas!.width = w;
    specCanvas!.height = h;
    ctx.putImageData(img, 0, 0);
  });

  $effect(() => {
    const ctx = waveCanvas?.getContext('2d');
    if (!ctx) return;
    const ink = getComputedStyle(waveCanvas!).color;
    ctx.clearRect(0, 0, W, WAVE_H);
    ctx.fillStyle = ink;
    const per = samples.length / W;
    for (let x = 0; x < W; x++) {
      let lo = 0;
      let hi = 0;
      const a = Math.floor(x * per);
      const b = Math.min(samples.length, Math.floor((x + 1) * per));
      for (let i = a; i < b; i++) {
        if (samples[i] < lo) lo = samples[i];
        if (samples[i] > hi) hi = samples[i];
      }
      const y0 = WAVE_H / 2 - hi * (WAVE_H / 2 - 2);
      const y1 = WAVE_H / 2 - lo * (WAVE_H / 2 - 2);
      ctx.fillRect(x, y0, 1, Math.max(1, y1 - y0));
    }
  });

  function pick(e: MouseEvent) {
    const r = (e.currentTarget as HTMLElement).getBoundingClientRect();
    onslice(Math.round(((e.clientX - r.left) / r.width) * (sg.frames.length - 1)));
  }

  const yOf = (hz: number) => SPEC_H - (hz / maxHz) * SPEC_H;
  const hzTicks = $derived(Array.from({ length: Math.floor(maxHz / 1000) + 1 }, (_, i) => i * 1000));
  const tTicks = $derived(Array.from({ length: Math.floor(seconds / 0.25) + 1 }, (_, i) => i * 0.25));
  const cursorX = $derived(((frame + 0.5) / sg.frames.length) * W);
  const slicePath = $derived(
    sliceSpec.map((db, b) => `${b ? 'L' : 'M'}${(((db - FLOOR) / -FLOOR) * 110).toFixed(1)} ${yOf(binHz(b, size, rate)).toFixed(1)}`).join(' '),
  );
</script>

<div class="plot">
  <div class="ylab wave-lab" aria-hidden="true">amplitude</div>
  <canvas class="wave" bind:this={waveCanvas} width={W} height={WAVE_H} aria-hidden="true"></canvas>
  <div></div>

  <div class="yaxis" aria-hidden="true">
    <span class="ylab">frequency (Hz)</span>
    {#each hzTicks as t (t)}
      <span class="tick mono" style="top: {yOf(t)}px">{t.toLocaleString('en')}</span>
    {/each}
  </div>
  <div class="spec">
    <canvas bind:this={specCanvas} onclick={pick} aria-hidden="true"></canvas>
    <svg viewBox="0 0 {W} {SPEC_H}" preserveAspectRatio="none" role="img" aria-label="Spectrogram. The chosen slice at {(frame * HOP / rate).toFixed(2)} seconds peaks at {Math.round(peak.hz)} hertz.">
      {#each guides as g (g.label)}
        <line x1="0" x2={W} y1={yOf(g.f)} y2={yOf(g.f)} class="guide" />
        <text x={W - 4} y={yOf(g.f) - 3} class="glabel">{g.label}</text>
      {/each}
      <line x1={cursorX} x2={cursorX} y1="0" y2={SPEC_H} class="cursor" />
    </svg>
  </div>
  <div class="slice">
    <svg viewBox="0 0 120 {SPEC_H}" role="img" aria-label="Spectrum of the chosen slice">
      {#each hzTicks as t (t)}
        <line x1="0" x2="120" y1={yOf(t)} y2={yOf(t)} class="grid" />
      {/each}
      <path d={slicePath} class="spath" />
      <circle cx={((peak.db - FLOOR) / -FLOOR) * 110} cy={yOf(peak.hz)} r="4" class="pk" />
    </svg>
  </div>

  <div></div>
  <div class="xaxis" aria-hidden="true">
    {#each tTicks as t (t)}
      <span class="tick mono" style="left: {(t / seconds) * 100}%">{t.toFixed(2)}</span>
    {/each}
    <span class="xlab">time (s)</span>
  </div>
  <p class="peak mono">peak {Math.round(peak.hz).toLocaleString('en')} Hz</p>
</div>

<style>
  .plot {
    display: grid;
    grid-template-columns: 56px 560px 120px;
    grid-template-rows: auto 230px 30px;
    column-gap: 8px;
    row-gap: 4px;
    align-items: start;
  }
  .wave {
    width: 560px;
    height: 70px;
    color: var(--ink);
    background: var(--surface-2);
    border-radius: 6px;
  }
  .ylab {
    font-size: 11.5px;
    color: var(--ink-soft);
  }
  .wave-lab {
    align-self: center;
    text-align: right;
  }
  .yaxis {
    position: relative;
    height: 230px;
  }
  .yaxis .ylab {
    position: absolute;
    left: -14px;
    top: 50%;
    transform: rotate(-90deg) translateX(50%);
    transform-origin: left top;
    white-space: nowrap;
  }
  .yaxis .tick {
    position: absolute;
    right: 0;
    transform: translateY(-50%);
    font-size: 11px;
    color: var(--ink-soft);
  }
  .spec {
    position: relative;
    width: 560px;
    height: 230px;
  }
  .spec canvas,
  .spec svg {
    position: absolute;
    inset: 0;
    width: 100%;
    height: 100%;
    border-radius: 6px;
  }
  .spec canvas {
    cursor: crosshair;
  }
  .spec svg {
    pointer-events: none;
  }
  .cursor {
    stroke: #fff;
    stroke-width: 2;
    stroke-dasharray: 5 4;
  }
  .guide {
    stroke: #7df9ff;
    stroke-width: 1.2;
    stroke-dasharray: 3 4;
  }
  .glabel {
    fill: #7df9ff;
    font-size: 11px;
    text-anchor: end;
    font-family: var(--font-mono);
  }
  .slice svg {
    width: 120px;
    height: 230px;
    background: var(--surface-2);
    border-radius: 6px;
  }
  .grid {
    stroke: var(--line);
    stroke-width: 1;
  }
  .spath {
    fill: none;
    stroke: var(--accent);
    stroke-width: 2;
  }
  .pk {
    fill: var(--sun);
    stroke: var(--ink);
    stroke-width: 1;
  }
  .xaxis {
    position: relative;
    height: 30px;
  }
  .xaxis .tick {
    position: absolute;
    top: 0;
    transform: translateX(-50%);
    font-size: 11px;
    color: var(--ink-soft);
  }
  .xlab {
    position: absolute;
    right: 0;
    bottom: 0;
    font-size: 11.5px;
    color: var(--ink-soft);
  }
  .peak {
    margin: 0;
    font-size: 12.5px;
    color: var(--ink);
    text-align: center;
  }

  /* iPad held upright: a narrower plot. Clicks are measured against the drawn size, and the
     overlay stretches with the canvas (preserveAspectRatio="none"). */
  @media (max-width: 1000px), (orientation: portrait) and (max-width: 1100px) {
    .plot {
      grid-template-columns: 56px 500px 120px;
    }
    .wave,
    .spec {
      width: 500px;
    }
  }

  /* Phones: the plot takes the width there is; the slice stands under it. */
  @media (max-width: 640px) {
    .plot {
      grid-template-columns: 44px minmax(0, 1fr);
      grid-template-rows: none;
    }
    .plot > div:empty {
      display: none;
    }
    .wave,
    .spec {
      width: 100%;
    }
    .wave-lab {
      font-size: 10px;
      margin-left: -10px;
    }
    .slice,
    .xaxis,
    .peak {
      grid-column: 2;
    }
    .xaxis {
      grid-row: 3;
    }
    .slice {
      grid-row: 4;
    }
    .slice svg {
      width: 100%;
    }
  }
</style>
