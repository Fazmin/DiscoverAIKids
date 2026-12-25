<!-- Lab 14: small error rates multiply. The chance that every step goes right is p to the power n. -->
<script lang="ts">
  import Figure from './parts/Figure.svelte';
  import type { VisualProps } from './index';

  let { tier, color }: VisualProps = $props();
  let steps = $state(10);
  let right = $state(95);
  const chances = $derived(Array.from({ length: steps }, (_, i) => (right / 100) ** (i + 1)));
  const end = $derived(chances[steps - 1]);
  const note = $derived(`${right}% per step, ${steps} ${steps === 1 ? 'step' : 'steps'}: the whole task has no mistakes about ${Math.round(end * 100)}% of the time.`);
</script>

<Figure {tier} {color} {note} label="How small errors build up over many steps">
  <svg viewBox="0 0 380 176" role="img" aria-label={note}>
    <line x1="34" x2="372" y1="10" y2="10" class="axis" />
    <line x1="34" x2="372" y1="150" y2="150" class="axis" />
    <text x="30" y="15" class="t soft end">100%</text>
    <text x="30" y="154" class="t soft end">0%</text>
    {#each chances as c, i}
      {const w = $derived(338 / Math.max(steps, 6))}
      <rect x={34 + i * w + w * 0.12} y={150 - c * 140} width={w * 0.76} height={c * 140} rx="3" class={['bar', { last: i === steps - 1 }]} />
    {/each}
    <text x={34 + ((steps - 0.5) * 338) / Math.max(steps, 6)} y={150 - end * 140 + (end > 0.2 ? 20 : -8)} class={['mid mono val', { above: end <= 0.2 }]}>{Math.round(end * 100)}%</text>
    <text x="34" y="170" class="t soft">after step 1</text>
    <text x="372" y="170" class="t soft end">more steps →</text>
  </svg>
  {#snippet controls()}
    <label><span>Steps <b class="num">{steps}</b></span><input type="range" min="1" max="20" bind:value={steps} aria-label="Number of steps" /></label>
    <label><span>Right each time <b class="num">{right}%</b></span><input type="range" min="80" max="99" bind:value={right} aria-label="Chance each step is right" /></label>
  {/snippet}
</Figure>

<style>
  .bar {
    fill: color-mix(in srgb, var(--c) 45%, var(--surface));
    transition: y var(--dur-fast), height var(--dur-fast);
  }
  .bar.last {
    fill: var(--c);
  }
  .val {
    fill: #fff;
    paint-order: stroke;
    stroke: #1b1838;
    stroke-width: 4;
    font-size: 14px;
    font-weight: 700;
  }
</style>
