<!-- Lab 4: the loss you can see. Each miss is drawn as a real square; the loss is their average. -->
<script lang="ts">
  import Figure from './parts/Figure.svelte';
  import type { VisualProps } from './index';

  let { tier, color }: VisualProps = $props();
  const U = 34; // pixels per unit, the same both ways, so the squares are square
  const DOTS = [[1, 1.4], [2.6, 1.7], [4.2, 3.4], [5.8, 3.3], [7.4, 5.0]];
  const X = (x: number) => 26 + x * U;
  const Y = (y: number) => 214 - y * U;
  let slope = $state(0.2);
  const misses = $derived(DOTS.map(([x, y]) => ({ x, y, on: slope * x + 0.4, e: y - (slope * x + 0.4) })));
  const loss = $derived(misses.reduce((s, m) => s + m.e * m.e, 0) / misses.length);
  const BEST = DOTS.reduce((s, [x, y]) => s + x * (y - 0.4), 0) / DOTS.reduce((s, [x]) => s + x * x, 0);
  const note = $derived(
    Math.abs(slope - BEST) < 0.03 ? 'That’s about as small as it gets. Training finds this spot automatically.' : 'Each square is one mistake, squared. Tilt the line to shrink them.',
  );
</script>

<Figure {tier} {color} {note} label="Squared errors between a line and some points">
  <svg viewBox="0 0 330 224" role="img" aria-label="Average squared distance {loss.toFixed(2)}">
    <path d="M26 8V214H322" class="axis" />
    {#each misses as m}
      {const s = $derived(Math.abs(m.e) * U)}
      <rect x={X(m.x) - (m.e > 0 ? s : 0)} y={Math.min(Y(m.y), Y(m.on))} width={s} height={s} class="sq" />
    {/each}
    <line x1={X(0)} y1={Y(0.4)} x2={X(8.6)} y2={Y(slope * 8.6 + 0.4)} class="line" />
    {#each DOTS as [x, y]}<circle cx={X(x)} cy={Y(y)} r="6" class="dot" />{/each}
    <text x="36" y="26" class="t strong">Loss: <tspan class="mono big">{loss.toFixed(2)}</tspan></text>
  </svg>
  {#snippet controls()}
    <label><span>Tilt the line</span><input type="range" min="0.1" max="0.76" step="0.01" bind:value={slope} aria-label="Slope of the line" /></label>
  {/snippet}
</Figure>

<style>
  .sq {
    fill: color-mix(in srgb, var(--rose) 34%, transparent);
    stroke: var(--rose);
    stroke-width: 1.5;
  }
  .line {
    stroke: var(--primary);
    stroke-width: 4;
  }
  .dot {
    fill: var(--ink);
  }
  .big {
    font-size: 20px;
  }
</style>
