<!-- World 5: which clue do all the cats share? Ears and whiskers do; colour doesn't. -->
<script lang="ts">
  import Cat from './parts/Cat.svelte';
  import Figure from './parts/Figure.svelte';
  import type { VisualProps } from './index';

  let { tier, color }: VisualProps = $props();
  type Clue = 'ears' | 'whiskers' | 'fur';
  const CLUES: [Clue, string][] = [['ears', 'Pointy ears'], ['whiskers', 'Whiskers'], ['fur', 'Orange fur']];
  const CATS = ['#ffb52e', '#c3c0dd', '#8d6a4f', '#fff3d6'];
  let clue = $state<Clue | null>(null);
  const has = (i: number) => clue !== 'fur' || i === 0;
  const note = $derived(
    clue === null ? 'Tap a clue. Do all the cats have it?' : clue === 'fur' ? 'Only one cat has it. Not a good clue!' : 'All the cats have it. That’s a pattern!',
  );
</script>

<Figure {tier} {color} {note} label="Looking for the pattern all the cats share">
  <div class="cats">
    {#each CATS as fur, i}
      <span class={['cat-card', { yes: clue && has(i), no: clue && !has(i) }]}>
        <svg viewBox="0 0 100 92" aria-hidden="true"><Cat {fur} lit={clue && has(i) ? clue : null} /></svg>
        <span class="mark" aria-hidden="true">{clue ? (has(i) ? '✓' : '✗') : ''}</span>
      </span>
    {/each}
  </div>
  {#snippet controls()}
    {#each CLUES as [id, name]}
      <button type="button" aria-pressed={clue === id} onclick={() => (clue = id)}>{name}</button>
    {/each}
  {/snippet}
</Figure>

<style>
  .cats {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 10px;
  }
  .cat-card {
    position: relative;
    padding: 8px 26px;
    border-radius: 14px;
    background: var(--surface-2);
    transition: opacity var(--dur);
  }
  .cat-card.yes {
    background: var(--mint-soft);
  }
  .cat-card.no {
    opacity: 0.55;
  }
  .mark {
    position: absolute;
    right: 10px;
    bottom: 4px;
    font-weight: 700;
    font-size: 22px;
  }
</style>
