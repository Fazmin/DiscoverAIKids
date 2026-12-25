<!-- Lab 7: add up simple waves and see the mixture, then the bars an FFT would find in it. -->
<script lang="ts">
  import Figure from './parts/Figure.svelte';
  import type { VisualProps } from './index';

  let { tier, color }: VisualProps = $props();
  const TONES = [
    { name: 'Low', hz: 200, cls: 'a' },
    { name: 'Middle', hz: 500, cls: 'b' },
    { name: 'High', hz: 1100, cls: 'c' },
  ];
  const AMP = [1, 0.7, 0.45];
  let on = $state([true, false, false]);
  const SLICE = 0.02; // seconds
  const N = 240;
  const sample = (t: number) => TONES.reduce((s, tone, i) => s + (on[i] ? AMP[i] * Math.sin(2 * Math.PI * tone.hz * t) : 0), 0);
  const wave = $derived(Array.from({ length: N }, (_, i) => sample((i / N) * SLICE)));
  const path = $derived('M' + wave.map((v, i) => `${10 + (i / N) * 360} ${(62 - v * 23).toFixed(1)}`).join('L'));
  // The real thing, not a drawing: a Fourier sum over this slice, one bar every 100 Hz.
  const bars = $derived(
    Array.from({ length: 13 }, (_, k) => {
      let [re, im] = [0, 0];
      wave.forEach((v, i) => {
        const a = (2 * Math.PI * k * 100 * SLICE * i) / N;
        re += v * Math.cos(a);
        im -= v * Math.sin(a);
      });
      return (2 * Math.hypot(re, im)) / N;
    }),
  );
  const count = $derived(on.filter(Boolean).length);
  const note = $derived(count === 0 ? 'Silence: a flat line, and no bars.' : count === 1 ? 'One simple wave, one bar. Add another tone.' : `The wave looks messy, but the bars show exactly which ${count} frequencies are inside.`);
</script>

<Figure {tier} {color} {note} label="Mixing simple waves and finding them again">
  <svg viewBox="0 0 380 222" role="img" aria-label="Frequencies found: {TONES.filter((_, i) => on[i]).map((t) => `${t.hz} hertz`).join(', ') || 'none'}">
    <text x="10" y="10" class="t soft">the sound: one short slice</text>
    <line x1="10" x2="370" y1="62" y2="62" class="axis" />
    <path d={path} class="wave" />
    <text x="10" y="126" class="t soft">what the FFT finds in it</text>
    <line x1="10" x2="370" y1="200" y2="200" class="axis" />
    {#each bars as b, k}
      <rect x={14 + k * 27.5} y={200 - b * 62} width="20" height={b * 62} rx="3" class="bar" />
    {/each}
    {#each TONES as t}<text x={24 + (t.hz / 100) * 27.5} y="217" class="t soft mid mono">{t.hz}</text>{/each}
    <text x="372" y="217" class="t soft end">Hz</text>
  </svg>
  {#snippet controls()}
    {#each TONES as t, i}<button type="button" aria-pressed={on[i]} onclick={() => (on[i] = !on[i])}>{t.name} <span class="mono">{t.hz} Hz</span></button>{/each}
  {/snippet}
</Figure>

<style>
  .wave {
    fill: none;
    stroke: var(--c);
    stroke-width: 3.5;
  }
  .bar {
    fill: var(--c);
    transition: y var(--dur), height var(--dur);
  }
</style>
