<!-- World 7: next-word guessing is counting. Which word came next most often in the writing? -->
<script lang="ts">
  import { sfx } from '$lib/sound';
  import Figure from './parts/Figure.svelte';
  import type { VisualProps } from './index';

  let { tier, color }: VisualProps = $props();
  const START = 'Happy birthday to';
  const READ = ['you', 'you', 'Grandpa', 'you', 'you', 'Mia'];
  let counted = $state(0);
  const tally = $derived(['you', 'Grandpa', 'Mia'].map((w) => ({ w, n: READ.slice(0, counted).filter((r) => r === w).length })));
  const all = $derived(counted === READ.length);
  const note = $derived(counted === 0 ? 'Count which word comes next!' : all ? '“you” came next most often. So that’s the best guess!' : 'Keep counting…');

  function next() {
    counted = all ? 0 : counted + 1;
    sfx.pop();
  }
</script>

<Figure {tier} {color} {note} label="Counting which word comes next">
  <ul class="lines">
    {#each READ as w, i}
      <li class={{ on: i < counted, now: i === counted - 1 }}>{START} <b>{w}</b></li>
    {/each}
  </ul>
  <div class="bars">
    {#each tally as t}
      <span class="w">{t.w}</span>
      <span class="track"><span class="fill" style="width: {t.n * 25}%"></span></span>
      <b>{t.n}</b>
    {/each}
  </div>
  {#snippet controls()}<button class="main" type="button" onclick={next}>{all ? 'Start again' : 'Count the next one'}</button>{/snippet}
</Figure>

<style>
  .lines {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 5px 8px;
    margin: 0 0 12px;
    padding: 0;
    list-style: none;
    font-size: 14.5px;
    line-height: 1.3;
  }
  .lines li {
    padding: 5px 8px;
    border-radius: 8px;
    background: var(--surface-2);
  }
  .lines li.on b {
    padding: 0 4px;
    border-radius: 5px;
    background: var(--sun);
    color: #1b1838;
  }
  .lines li.now {
    outline: 2px solid var(--primary);
  }
  .bars {
    display: grid;
    grid-template-columns: auto minmax(0, 1fr) 1em;
    align-items: center;
    gap: 6px 10px;
    font-size: 18px;
  }
  .track {
    height: 22px;
    border-radius: 11px;
    background: var(--surface-2);
    overflow: hidden;
  }
  .fill {
    display: block;
    height: 100%;
    border-radius: 11px;
    background: var(--c);
    transition: width var(--dur) var(--ease-out);
  }
</style>
