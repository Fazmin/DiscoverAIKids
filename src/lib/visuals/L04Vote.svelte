<!-- Lab 4: k-nearest neighbours. The nearest k examples vote; the answer can change with k. -->
<script lang="ts">
  import Figure from './parts/Figure.svelte';
  import type { VisualProps } from './index';

  let { tier, color }: VisualProps = $props();
  const NEW = [196, 108];
  const PETS = ([
    [222, 90, 'cat'], [158, 128, 'dog'], [168, 72, 'dog'], [240, 140, 'cat'], [142, 92, 'dog'], [150, 164, 'dog'],
    [292, 58, 'cat'], [318, 112, 'cat'], [286, 172, 'cat'], [262, 34, 'cat'], [78, 60, 'dog'], [62, 132, 'dog'], [104, 176, 'dog'], [340, 176, 'cat'],
  ] as [number, number, 'cat' | 'dog'][])
    .map(([x, y, k]) => ({ x, y, k, d: Math.hypot(x - NEW[0], y - NEW[1]) }))
    .sort((a, b) => a.d - b.d);
  let k = $state(1);
  const near = $derived(PETS.slice(0, k));
  const cats = $derived(near.filter((p) => p.k === 'cat').length);
  const note = $derived(`k = ${k}: ${cats} cat ${cats === 1 ? 'vote' : 'votes'}, ${k - cats} dog. The answer is ${cats > k - cats ? 'cat' : 'dog'}.${k === 1 ? ' Does it change with more voters?' : ''}`);
</script>

<Figure {tier} {color} {note} label="The nearest examples vote">
  <svg viewBox="0 0 380 210" role="img" aria-label={note}>
    <circle cx={NEW[0]} cy={NEW[1]} r={near[k - 1].d + 16} class="reach" />
    {#each PETS as p, i}
      {#if i < k}<line x1={NEW[0]} y1={NEW[1]} x2={p.x} y2={p.y} class="link" />{/if}
      <text x={p.x} y={p.y + 9} class={['mid pet', { far: i >= k }]}>{p.k === 'cat' ? '🐱' : '🐶'}</text>
    {/each}
    <circle cx={NEW[0]} cy={NEW[1]} r="16" class="new" />
    <text x={NEW[0]} y={NEW[1] + 7} class="mid q">?</text>
  </svg>
  {#snippet controls()}
    {#each [1, 3, 5] as n}<button type="button" aria-pressed={k === n} onclick={() => (k = n)}>k = {n}</button>{/each}
  {/snippet}
</Figure>

<style>
  .reach {
    fill: color-mix(in srgb, var(--c) 14%, transparent);
    stroke: var(--c);
    stroke-width: 2;
    stroke-dasharray: 5 6;
    transition: r var(--dur) var(--ease-out);
  }
  .link {
    stroke: var(--ink);
    stroke-width: 2.5;
  }
  .pet {
    font-size: 27px;
    font-family: var(--font-emoji);
    transition: opacity var(--dur);
  }
  .far {
    opacity: 0.4;
  }
  .new {
    fill: #ffd02e;
    stroke: #1b1838;
    stroke-width: 2.5;
  }
  .q {
    font: 700 20px var(--font-heading);
    fill: #1b1838;
  }
</style>
