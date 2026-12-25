<!-- Lab 8: a sentence as people see it, then as tokens, then as the numbers the model gets. -->
<script lang="ts">
  import Figure from './parts/Figure.svelte';
  import type { VisualProps } from './index';

  let { tier, color }: VisualProps = $props();
  // Split the way real tokenizers do (common words whole, rarer ones in pieces); the IDs are made up.
  const SENTENCES = [
    [['The', 464], [' cat', 3797], [' sat', 3332], ['.', 13]],
    [['Unbeliev', 38012], ['ably', 1346], [' fast', 3049], [' robots', 14193], ['!', 0]],
    [['My', 3666], [' tric', 28218], ['erat', 263], ['ops', 2840], [' snores', 49201], ['.', 13]],
  ] as [string, number][][];
  const VIEWS = ['Words', 'Tokens', 'Numbers'];
  let s = $state(0);
  let view = $state(0);
  const toks = $derived(SENTENCES[s]);
  const text = $derived(toks.map((t) => t[0]).join(''));
  const words = $derived(text.split(' ').length);
  const note = $derived(
    view === 0 ? `You see ${words} words.` : view === 1 ? `The model sees ${toks.length} tokens. ${s === 0 ? 'Common words are one token each, and so is the full stop.' : 'Rarer words are split into pieces.'}` : 'Each token is swapped for its ID number (made up here). This list is all the model gets.',
  );
</script>

<Figure {tier} {color} {note} label="A sentence split into tokens">
  <p class={['line', { whole: view === 0 }]}>
    {#if view === 0}{text}{:else}{#each toks as [t, id], i}<span class={['tok', `k${i % 4}`]}>{view === 1 ? t.trim() : id}</span>{/each}{/if}
  </p>
  {#snippet controls()}
    {#each VIEWS as v, i}<button type="button" aria-pressed={view === i} onclick={() => (view = i)}>{v}</button>{/each}
    <button class="main" type="button" onclick={() => (s = (s + 1) % SENTENCES.length)}>Another sentence</button>
  {/snippet}
</Figure>

<style>
  .line {
    display: flex;
    flex-wrap: wrap;
    align-content: center;
    justify-content: center;
    gap: 6px;
    min-height: 108px;
    margin: 0;
    font-size: 23px;
    text-align: center;
  }
  .tok {
    padding: 5px 10px;
    border-radius: 6px;
    background: color-mix(in srgb, var(--k) 30%, var(--surface));
    font-family: var(--font-mono);
    font-size: 19px;
    animation: pop-in var(--dur) var(--ease-out) both;
  }
  .k0 {
    --k: var(--sky);
  }
  .k1 {
    --k: var(--sun);
  }
  .k2 {
    --k: var(--mint);
  }
  .k3 {
    --k: var(--rose);
  }
</style>
