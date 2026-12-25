<!-- World 10: a bubble of cat shows. Trying something new pops it. -->
<script lang="ts">
  import { sfx } from '$lib/sound';
  import Figure from './parts/Figure.svelte';
  import type { VisualProps } from './index';

  let { tier, color }: VisualProps = $props();
  const NEW = ['🚀', '⚽', '🎵', '🌍', '🎨', '🐠'];
  let popped = $state(false);
  const SPOTS = [[128, 78], [200, 56], [272, 78], [128, 158], [200, 176], [272, 158]];
  const note = $derived(popped ? 'Pop! Now the app has lots of things to show you.' : 'Only cat shows in here! How do you get out?');
</script>

<Figure {tier} {color} {note} label="A filter bubble">
  <svg viewBox="0 0 400 236" role="img" aria-label={popped ? 'Many kinds of show: space, football, music, the Earth, art and fish' : 'A bubble with only cat shows inside'}>
    {#if popped}
      <g class="bits">{#each { length: 12 }, i}<line x1="200" y1="6" x2="200" y2="20" transform="rotate({i * 30} 200 117)" />{/each}</g>
    {:else}
      {#each [[34, 60], [366, 50], [30, 176], [370, 180]] as [x, y], i}<text {x} {y} class="pic out">{NEW[i]}</text>{/each}
      <circle cx="200" cy="117" r="111" class="bubble" />
      <path d="M124 64Q144 36 176 26" class="shine" />
    {/if}
    {#each SPOTS as [x, y], i}
      {#key popped}
        <text x={popped ? 200 + (x - 200) * 1.7 : x} y={y + 14} class={['pic', { fly: popped }]} style="animation-delay: {i * 50}ms">{popped ? NEW[i] : '🐱'}</text>
      {/key}
    {/each}
    {#if popped}<text x="200" y="134" class="pic">🐱</text>{/if}
  </svg>
  {#snippet controls()}
    <button class="main" type="button" onclick={() => ((popped = !popped), popped ? sfx.chime() : sfx.pop())}>{popped ? 'Only cats again' : 'Try something new'}</button>
  {/snippet}
</Figure>

<style>
  .pic {
    font-size: 46px;
    font-family: var(--font-emoji);
    text-anchor: middle;
  }
  .out {
    opacity: 0.35;
    font-size: 36px;
  }
  .bubble {
    fill: color-mix(in srgb, var(--sky) 20%, transparent);
    stroke: var(--sky);
    stroke-width: 4;
  }
  .shine {
    fill: none;
    stroke: #fff;
    stroke-width: 8;
    opacity: 0.8;
  }
  .bits line {
    stroke: var(--sky);
    stroke-width: 5;
  }
  .fly {
    transform-box: fill-box;
    transform-origin: center;
    animation: pop-in var(--dur-slow) var(--ease-spring) both;
  }
</style>
