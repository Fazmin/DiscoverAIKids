<!-- World 1: Bit is shown cats one by one, and gets surer about a cat it has never seen. -->
<script lang="ts">
  import Bit from '$lib/components/Bit.svelte';
  import { sfx } from '$lib/sound';
  import Cat from './parts/Cat.svelte';
  import Figure from './parts/Figure.svelte';
  import type { VisualProps } from './index';

  let { tier, color }: VisualProps = $props();
  const FURS = ['#ffb52e', '#c3c0dd', '#fff3d6', '#8d6a4f', '#ff9d7a'];
  let shown = $state(0);
  const guess = $derived(shown === 0 ? 'Hmm… ?' : shown < 3 ? 'A cat… maybe?' : shown < 5 ? 'I think it’s a cat!' : 'That’s a cat!');
  const note = $derived(shown === 0 ? 'Show Bit some cats!' : shown < 5 ? 'More examples help Bit guess.' : 'Bit never saw this grey cat before. It learned from the others!');

  function add() {
    shown = shown >= FURS.length ? 0 : shown + 1;
    sfx.pop();
  }
</script>

<Figure {tier} {color} {note} label="Bit learns what cats look like from examples">
  <div class="examples" role="group" aria-label="{shown} examples of cats shown">
    {#each FURS as fur, i}
      <span class={['ex', { on: i < shown }]}>
        {#if i < shown}<svg viewBox="0 0 100 92" aria-hidden="true"><Cat {fur} /></svg><b>cat</b>{/if}
      </span>
    {/each}
  </div>
  <div class="test">
    <Bit size={104} {color} mood={shown >= 3 ? 'cheer' : 'think'} />
    <p class="guess">{guess}</p>
    <span class="new"><svg viewBox="0 0 100 92" aria-hidden="true"><Cat fur="#8f94a8" /></svg><b>new!</b></span>
  </div>
  {#snippet controls()}<button class="main" type="button" onclick={add}>{shown >= FURS.length ? 'Start again' : 'Show a cat'}</button>{/snippet}
</Figure>

<style>
  .examples {
    display: grid;
    grid-template-columns: repeat(5, minmax(0, 1fr));
    gap: 6px;
  }
  .ex {
    aspect-ratio: 0.8;
    padding: 6px 4px 0;
    border: var(--w-thin) dashed var(--edge-quiet);
    border-radius: 10px;
    text-align: center;
    font-size: 15px;
    line-height: 1.3;
  }
  .ex.on {
    border-style: solid;
    background: var(--surface-2);
    animation: pop-in var(--dur) var(--ease-spring) both;
  }
  .test {
    display: grid;
    grid-template-columns: auto minmax(0, 1fr) 76px;
    align-items: center;
    gap: 10px;
    margin-top: 12px;
  }
  .guess {
    margin: 0;
    padding: 10px 12px;
    border-radius: 16px;
    background: var(--surface-2);
    font-family: var(--font-speech);
    font-weight: 700;
    font-size: 19px;
    text-align: center;
  }
  .new {
    text-align: center;
    font-size: 15px;
  }
</style>
