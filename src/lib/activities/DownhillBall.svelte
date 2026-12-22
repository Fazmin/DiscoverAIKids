<!--
  Gradient descent you can watch. Fit a line by hand with the slope slider, then let
  the computer "roll downhill" on the error valley with a learning rate you choose.

  metrics: { ranAuto, overshoot, bestLoss (×1000, rounded) }
-->
<script lang="ts">
  import Button from '$lib/components/Button.svelte';
  import Icon from '$lib/components/Icon.svelte';
  import { RATES, bestSlope, loss, makeData, step } from '$lib/sims/gradient';
  import { sfx } from '$lib/sound';
  import type { ActivityProps } from './types';

  let { oncomplete }: ActivityProps = $props();

  const data = makeData(3);
  const best = bestSlope(data);
  const M_MIN = -0.4;
  const M_MAX = 2.0;
  const W = 420;
  const H = 300;
  const pad = 30;

  let m = $state(0.2);
  let rate = $state<keyof typeof RATES>('right');
  let running = $state(false);
  let trail = $state<number[]>([]);
  let note = $state('Drag the slider to tilt the line. Try to make the error as small as you can.');
  let slid = false;
  let ranAuto = 0;
  let overshoot = 0;
  let bestLoss = Infinity;
  let done = false;

  const err = $derived(loss(m, data));
  const maxLoss = Math.max(loss(M_MIN, data), loss(M_MAX, data));

  // scatter plot scales
  const px = (x: number) => pad + (x / 5.5) * (W - 2 * pad);
  const py = (y: number) => H - pad - (y / 5.5) * (H - 2 * pad);
  // loss valley scales
  const vx = (mm: number) => pad + ((mm - M_MIN) / (M_MAX - M_MIN)) * (W - 2 * pad);
  const vy = (l: number) => H - pad - Math.sqrt(l / maxLoss) * (H - 2 * pad);
  const curve = Array.from({ length: 80 }, (_, i) => {
    const mm = M_MIN + ((M_MAX - M_MIN) * i) / 79;
    return `${i ? 'L' : 'M'} ${vx(mm).toFixed(1)} ${vy(loss(mm, data)).toFixed(1)}`;
  }).join(' ');

  function record() {
    bestLoss = Math.min(bestLoss, err);
    if (!done && slid && ranAuto) {
      done = true;
      oncomplete({ ranAuto, overshoot, bestLoss: Math.round(bestLoss * 1000) });
    }
  }

  function onSlide() {
    slid = true;
    trail = [];
    record();
  }

  async function learn() {
    if (running) return;
    running = true;
    trail = [m];
    sfx.pop();
    const r = RATES[rate];
    let flips = 0;
    for (let i = 0; i < 30; i++) {
      const before = m - best;
      const next = Math.min(M_MAX, Math.max(M_MIN, step(m, r, data)));
      if (Math.sign(next - best) !== Math.sign(before) && Math.abs(before) > 0.002) flips += 1;
      m = next;
      trail = [...trail, m];
      await new Promise((res) => setTimeout(res, 140));
      if (Math.abs(m - best) < 0.002) break;
    }
    ranAuto = 1;
    if (flips >= 3) overshoot = 1;
    note =
      rate === 'big'
        ? 'Whoa! The steps are too big: the ball keeps jumping over the bottom of the valley.'
        : rate === 'tiny'
          ? 'Tiny steps are safe, but slow. The ball is still on its way down.'
          : 'Just right: big steps when the slope is steep, small ones near the bottom.';
    running = false;
    sfx.chime();
    record();
  }
</script>

<div class="gd">
  <div class="card panel">
    <p class="eyebrow">The data and your line</p>
    <svg viewBox="0 0 {W} {H}" role="img" aria-label="Points with a line through the origin; red segments show each error">
      <rect x={pad} y={pad} width={W - 2 * pad} height={H - 2 * pad} rx="8" class="bg" />
      {#each data.xs as x, i}
        <line x1={px(x)} y1={py(data.ys[i])} x2={px(x)} y2={py(m * x)} class="resid" />
      {/each}
      <line x1={px(0)} y1={py(0)} x2={px(5.5)} y2={py(m * 5.5)} class="fit" />
      {#each data.xs as x, i}
        <circle cx={px(x)} cy={py(data.ys[i])} r="6" class="pt" />
      {/each}
    </svg>
    <label class="slider">
      <span>Slope of the line: <b class="mono">{m.toFixed(2)}</b></span>
      <input type="range" min={M_MIN} max={M_MAX} step="0.01" bind:value={m} oninput={onSlide} disabled={running} />
    </label>
  </div>

  <div class="card panel">
    <p class="eyebrow">The error valley</p>
    <svg viewBox="0 0 {W} {H}" role="img" aria-label="Error for each slope, a valley shape; the ball shows the current slope">
      <path d={curve} class="valley" />
      {#each trail as t, i}
        <circle cx={vx(t)} cy={vy(loss(t, data))} r="3.5" class="trail" style="opacity: {0.25 + (0.6 * i) / Math.max(1, trail.length)}" />
      {/each}
      <circle cx={vx(m)} cy={vy(err) - 11} r="11" class="ball" />
      <line x1={vx(best)} y1={H - pad} x2={vx(best)} y2={H - pad + 8} class="tick" />
      <text x={W / 2} y={H - 6} text-anchor="middle" class="axis">slope →</text>
    </svg>
    <p class="error">Error score <b class="mono">{err.toFixed(3)}</b></p>

    <div class="rates" role="radiogroup" aria-label="Learning rate">
      {#each [['tiny', 'Tiny steps'], ['right', 'Just right'], ['big', 'Too big']] as [key, label]}
        <button class={['rate', { on: rate === key }]} role="radio" aria-checked={rate === key} disabled={running} onclick={() => (rate = key as keyof typeof RATES)}>{label}</button>
      {/each}
    </div>
    <Button onclick={learn} disabled={running}><Icon name="play" size={18} /> Let the computer learn</Button>
  </div>
  <p class="note" aria-live="polite">{note}</p>
</div>

<style>
  .gd {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 18px;
  }
  .panel {
    padding: 16px 18px;
    display: flex;
    flex-direction: column;
    gap: 10px;
  }
  .eyebrow {
    margin: 0;
  }
  svg {
    width: 100%;
    height: auto;
    display: block;
  }
  .bg {
    fill: var(--surface-2);
  }
  .resid {
    stroke: var(--rose);
    stroke-width: 2.5;
    opacity: 0.85;
  }
  .fit {
    stroke: var(--primary);
    stroke-width: 4;
    stroke-linecap: round;
  }
  .pt {
    fill: var(--ink);
  }
  .valley {
    fill: none;
    stroke: var(--primary);
    stroke-width: 4;
    stroke-linecap: round;
  }
  .trail {
    fill: var(--coral);
  }
  .ball {
    fill: var(--sun);
    stroke: var(--sun-deep);
    stroke-width: 3;
    transition: cx 0.12s linear, cy 0.12s linear;
  }
  .tick {
    stroke: var(--mint);
    stroke-width: 4;
  }
  .axis {
    fill: var(--ink-soft);
    font-size: 13px;
  }
  .slider {
    display: grid;
    gap: 6px;
  }
  input[type='range'] {
    width: 100%;
    height: 30px;
    accent-color: var(--primary);
  }
  .error {
    margin: 0;
    font-size: var(--fs-h3);
    font-family: var(--font-display);
  }
  .rates {
    display: flex;
    gap: 6px;
  }
  .rate {
    flex: 1;
    min-height: 42px;
    border-radius: var(--radius-sm);
    border: var(--w-thin) solid var(--edge-quiet);
    background: var(--surface);
    cursor: pointer;
  }
  .rate.on {
    background: var(--primary);
    border-color: var(--primary);
    color: var(--primary-ink);
  }
  .note {
    grid-column: 1 / -1;
    margin: 0;
    padding: 12px 16px;
    border-radius: var(--radius);
    background: var(--surface);
    border: var(--w-thin) solid var(--edge-quiet);
  }
</style>
