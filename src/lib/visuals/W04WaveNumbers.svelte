<!-- World 4: a sound wave, and the numbers a microphone turns it into. Loud makes big numbers. -->
<script lang="ts">
  import Figure from './parts/Figure.svelte';
  import type { VisualProps } from './index';

  let { tier, color }: VisualProps = $props();
  let loud = $state(true);
  let high = $state(false);
  const W = 380;
  const COUNT = 10;
  const at = (x: number) => Math.sin((x / W) * Math.PI * 2 * (high ? 3.4 : 1.6)) * (loud ? 9 : 3);
  const path = $derived('M' + Array.from({ length: 191 }, (_, i) => `${i * 2} ${(90 - at(i * 2) * 8).toFixed(1)}`).join('L'));
  const samples = $derived(Array.from({ length: COUNT }, (_, i) => ((i + 0.5) * W) / COUNT).map((x) => ({ x, v: Math.round(at(x)) })));
  const note = $derived(`${loud ? 'Loud: tall waves, big numbers.' : 'Quiet: little waves, small numbers.'} ${high ? 'High: lots of wiggles!' : 'Low: slow wiggles.'}`);
</script>

<Figure {tier} {color} {note} label="A sound wave turned into numbers">
  <svg viewBox="0 0 {W} 222" role="img" aria-label="Wave numbers: {samples.map((s) => s.v).join(', ')}">
    <line x1="0" x2={W} y1="90" y2="90" class="axis" />
    <path d={path} class="wave" />
    {#each samples as s}
      <line x1={s.x} x2={s.x} y1="90" y2={90 - s.v * 8} class="stem" />
      <circle cx={s.x} cy={90 - s.v * 8} r="6" class="dot" />
      <rect x={s.x - 17} y="184" width="34" height="34" rx="8" class="box" />
      <text x={s.x} y="207" class="t strong mid">{s.v < 0 ? `−${-s.v}` : s.v}</text>
    {/each}
  </svg>
  {#snippet controls()}
    <button type="button" aria-pressed={!loud} onclick={() => (loud = false)}>Quiet</button>
    <button type="button" aria-pressed={loud} onclick={() => (loud = true)}>Loud</button>
    <button type="button" aria-pressed={!high} onclick={() => (high = false)}>Low</button>
    <button type="button" aria-pressed={high} onclick={() => (high = true)}>High</button>
  {/snippet}
</Figure>

<style>
  .wave {
    fill: none;
    stroke: var(--c);
    stroke-width: 5;
  }
  .stem {
    stroke: var(--ink-soft);
    stroke-width: 2;
    stroke-dasharray: 3 5;
  }
  .dot {
    fill: var(--sun);
    stroke: #1b1838;
    stroke-width: 2.5;
  }
  .box {
    fill: var(--surface-2);
  }
</style>
